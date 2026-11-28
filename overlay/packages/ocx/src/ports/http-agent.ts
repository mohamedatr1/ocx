import { assertAgentAdapter, type AgentAdapter, type AgentEvent, type AgentSession, type AgentStartInput } from "./agent.js"

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

export type HttpAgentOptions = {
  readonly id?: string
  readonly baseUrl: string
  readonly token?: string
  readonly headers?: Record<string, string>
  readonly fetch?: FetchLike
}

function parseEvent(line: string): AgentEvent | undefined {
  let value: unknown
  try { value = JSON.parse(line) } catch { return undefined }
  if (!value || typeof value !== "object") return undefined
  const event = value as Record<string, unknown>
  if (event.type === "text" && typeof event.text === "string") return { type: "text", text: event.text }
  if (event.type === "tool" && typeof event.name === "string") return { type: "tool", name: event.name, status: String(event.status ?? "unknown") }
  if (event.type === "approval" && typeof event.id === "string") return { type: "approval", id: event.id, action: String(event.action ?? "unknown") }
  if (event.type === "error") return { type: "error", message: String(event.message ?? "agent error") }
  if (event.type === "done" && (event.outcome === "succeeded" || event.outcome === "failed" || event.outcome === "interrupted")) {
    return { type: "done", outcome: event.outcome }
  }
  return undefined
}

/**
 * Generic JSON/SSE protocol adapter. The endpoint contract is documented here,
 * not inferred from a vendor name. It is conformance-tested against a local
 * server; a real vendor integration must add its own authentication/quota
 * review before being described as production-grade.
 */
export class HttpAgentAdapter implements AgentAdapter {
  readonly version = 1 as const
  readonly id: string
  readonly integration = "protocol" as const
  private readonly baseUrl: string
  private readonly token?: string
  private readonly headers: Record<string, string>
  private readonly request: FetchLike

  constructor(options: HttpAgentOptions) {
    this.id = options.id ?? "http-protocol"
    this.baseUrl = options.baseUrl.replace(/\/+$/, "")
    this.token = options.token
    this.headers = options.headers ?? {}
    this.request = options.fetch ?? ((input, init) => fetch(input, init))
    assertAgentAdapter(this)
  }

  capabilities() {
    return { context: true, memory: false, tools: true, approvals: true, streaming: true, verification: false }
  }

  private headersFor(extra: Record<string, string> = {}) {
    return {
      ...this.headers,
      ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
      ...extra,
    }
  }

  async start(input: AgentStartInput): Promise<AgentSession> {
    const response = await this.request(`${this.baseUrl}/sessions`, {
      method: "POST",
      headers: this.headersFor({ "content-type": "application/json", accept: "application/json" }),
      body: JSON.stringify({ task: input.task, directory: input.directory, context: input.context, model: input.model }),
    })
    if (!response.ok) throw new Error(`HTTP agent start failed: ${response.status}`)
    const value = (await response.json()) as { id?: unknown }
    if (typeof value.id !== "string" || value.id.length < 2 || value.id.length > 200) throw new Error("HTTP agent returned an invalid session id")
    const id = value.id
    const events = async function* (adapter: HttpAgentAdapter): AsyncIterable<AgentEvent> {
      const stream = await adapter.request(`${adapter.baseUrl}/sessions/${encodeURIComponent(id)}/events`, {
        headers: adapter.headersFor({ accept: "text/event-stream" }),
      })
      if (!stream.ok || !stream.body) throw new Error(`HTTP agent event stream failed: ${stream.status}`)
      const reader = stream.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      try {
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          buffer += decoder.decode(chunk.value, { stream: true })
          const lines = buffer.split(/\r?\n/)
          buffer = lines.pop() ?? ""
          for (const line of lines) {
            const data = line.startsWith("data:") ? line.slice(5).trim() : line.trim()
            if (!data) continue
            const event = parseEvent(data)
            if (event) yield event
          }
        }
      } finally {
        reader.releaseLock()
      }
    }
    return {
      id,
      events: () => events(this),
      interrupt: async () => {
        const result = await this.request(`${this.baseUrl}/sessions/${encodeURIComponent(id)}/interrupt`, { method: "POST", headers: this.headersFor() })
        return result.ok
      },
      close: async () => {
        await this.request(`${this.baseUrl}/sessions/${encodeURIComponent(id)}/close`, { method: "POST", headers: this.headersFor() }).catch(() => undefined)
      },
    }
  }
}
