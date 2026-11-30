import crypto from "node:crypto"
import { killProcessTree } from "../util/process.js"
import { assertAgentAdapter, type AgentAdapter, type AgentEvent, type AgentSession, type AgentStartInput } from "./agent.js"

export type ProcessAgentOptions = {
  readonly id: string
  readonly integration?: AgentAdapter["integration"]
  readonly command: (input: AgentStartInput) => string[]
  readonly timeoutMs?: number
  readonly maxOutputBytes?: number
}

/**
 * Process/CLI adapter. The child is treated as untrusted: no shell is used,
 * stdout is parsed as JSONL when possible, output is bounded, and interruption
 * kills the process tree. A vendor adapter must wrap this with its own official
 * contract.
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
      stderr: "pipe",
      detached: process.platform !== "win32",
    })
    const id = "agent_" + crypto.randomBytes(8).toString("hex")
    const maxOutput = this.options.maxOutputBytes ?? 4 * 1024 * 1024
    let timedOut = false
    const timeout = setTimeout(() => {
      timedOut = true
      killProcessTree(child, "SIGTERM")
      setTimeout(() => killProcessTree(child, "SIGKILL"), 1_500).unref?.()
    }, this.options.timeoutMs ?? 120_000)
    void drain(child.stderr, maxOutput)
    const events = async function* (): AsyncIterable<AgentEvent> {
      const reader = child.stdout.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      let bytes = 0
      let finished = false
      try {
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          bytes += chunk.value.byteLength
          if (bytes > maxOutput) {
            killProcessTree(child, "SIGKILL")
            yield { type: "error", message: `agent output exceeded ${maxOutput} bytes`, retryable: false }
            return
          }
          buffer += decoder.decode(chunk.value, { stream: true })
          if (buffer.length > 1024 * 1024) {
            killProcessTree(child, "SIGKILL")
            yield { type: "error", message: "agent emitted an unterminated line larger than 1 MiB", retryable: false }
            return
          }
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
      if (timedOut) {
        yield { type: "error", message: "agent attempt timed out", retryable: true }
        yield { type: "done", outcome: "failed" }
        return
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
        killProcessTree(child, "SIGTERM")
        return true
      },
      close: async () => {
        clearTimeout(timeout)
        if (child.exitCode === null) killProcessTree(child, "SIGKILL")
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
  if (event.type === "error") return { type: "error", message: String(event.message ?? "agent error"), retryable: event.retryable === true ? true : event.retryable === false ? false : undefined }
  if (event.type === "done" || event.type === "task_complete") return { type: "done", outcome: event.outcome === "failed" ? "failed" : "succeeded" }
  if (event.type === "tool" || event.type === "tool_call" || event.type === "tool_use") {
    const item = event.item as Record<string, unknown> | undefined
    const callId = typeof event.call_id === "string" ? event.call_id : typeof event.callId === "string" ? event.callId : typeof item?.id === "string" ? item.id : undefined
    return { type: "tool", name: String(event.name ?? item?.name ?? "tool"), status: String(event.status ?? "running"), ...(callId ? { callId } : {}) }
  }
  if (typeof event.text === "string") return { type: "text", text: event.text }
  const item = event.item as Record<string, unknown> | undefined
  if (item && typeof item.text === "string") return { type: "text", text: item.text }
  return undefined
}

async function drain(stream: ReadableStream<Uint8Array>, max: number) {
  const reader = stream.getReader()
  let bytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return
      bytes += value.byteLength
      if (bytes > max) continue
    }
  } finally {
    reader.releaseLock()
  }
}

/** Disabled-by-default Codex CLI spike; it is not wired into the runner. */
export function codexCliAdapter(executable = "codex"): AgentAdapter {
  return new ProcessAgentAdapter({
    id: "codex-cli",
    integration: "experimental",
    command: (input) => [executable, "exec", "--json", "--ephemeral", "--skip-git-repo-check", "-C", input.directory, input.task],
  })
}
