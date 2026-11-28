import crypto from "node:crypto"
import { assertAgentAdapter, type AgentAdapter, type AgentEvent, type AgentSession, type AgentStartInput } from "./agent.js"

export type ProcessAgentOptions = {
  readonly id: string
  readonly integration?: AgentAdapter["integration"]
  readonly command: (input: AgentStartInput) => string[]
}

/**
 * Process/CLI adapter spike. The child is treated as untrusted: no shell is
 * used, stdout is parsed as JSONL when possible, and interruption is an explicit
 * process kill. A vendor adapter must wrap this with its own official contract.
 */
export class ProcessAgentAdapter implements AgentAdapter {
  readonly version = 1 as const
  readonly integration: AgentAdapter["integration"]
  constructor(private readonly options: ProcessAgentOptions) {
    this.id = options.id
    this.integration = options.integration ?? "cli"
    assertAgentAdapter(this)
  }

  readonly id: string

  capabilities() {
    return { context: false, memory: false, tools: true, approvals: false, streaming: true, verification: false }
  }

  async start(input: AgentStartInput): Promise<AgentSession> {
    const child = Bun.spawn({
      cmd: this.options.command(input),
      cwd: input.directory,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "ignore",
    })
    const id = "agent_" + crypto.randomBytes(8).toString("hex")
    const events = async function* (): AsyncIterable<AgentEvent> {
      const reader = child.stdout.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      let finished = false
      try {
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          buffer += decoder.decode(chunk.value, { stream: true })
          const lines = buffer.split(/\r?\n/)
          buffer = lines.pop() ?? ""
          for (const line of lines) {
            if (!line.trim()) continue
            const event = parseLine(line)
            if (event?.type === "done") finished = true
            if (event) yield event
          }
        }
        if (buffer.trim()) {
          const event = parseLine(buffer)
          if (event) yield event
        }
      } finally {
        reader.releaseLock()
      }
      if (!finished) {
        const code = await child.exited
        yield { type: "done", outcome: code === 0 ? "succeeded" : "failed" }
      }
    }
    return {
      id,
      events,
      interrupt: async () => {
        if (child.exitCode !== null) return false
        child.kill()
        return true
      },
      close: async () => {
        if (child.exitCode === null) child.kill()
        await child.exited
      },
    }
  }
}

function parseLine(line: string): AgentEvent | undefined {
  let value: unknown
  try { value = JSON.parse(line) } catch { return { type: "text", text: line } }
  if (!value || typeof value !== "object") return
  const event = value as Record<string, unknown>
  if (event.type === "error") return { type: "error", message: String(event.message ?? "agent error") }
  if (event.type === "done" || event.type === "task_complete") return { type: "done", outcome: event.outcome === "failed" ? "failed" : "succeeded" }
  if (typeof event.text === "string") return { type: "text", text: event.text }
  const item = event.item as Record<string, unknown> | undefined
  if (item && typeof item.text === "string") return { type: "text", text: item.text }
  return undefined
}

/** Disabled-by-default Codex CLI spike; it is not wired into the runner. */
export function codexCliAdapter(executable = "codex"): AgentAdapter {
  return new ProcessAgentAdapter({
    id: "codex-cli",
    integration: "experimental",
    command: (input) => [executable, "exec", "--json", "--ephemeral", "--skip-git-repo-check", "-C", input.directory, input.task],
  })
}
