import { assertAgentAdapter, type AgentAdapter, type AgentEvent, type AgentSession, type AgentStartInput } from "./agent.js"
import { parseProviderJson, providerError, ProviderError, sessionIDFrom } from "./provider-errors.js"

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

export type HttpAgentOptions = {
  readonly id?: string
  readonly baseUrl: string
  readonly token?: string
  readonly headers?: Record<string, string>
  readonly fetch?: FetchLike
  readonly timeoutMs?: number
  readonly reconnectAttempts?: number
  readonly reconnectDelayMs?: number
  readonly maxEventBytes?: number
  readonly signal?: AbortSignal
}

type WireEvent = { event: AgentEvent; id?: string; seq?: number }

function parseWire(line: string): WireEvent | undefined {
  let value: unknown
  try { value = JSON.parse(line) } catch { return undefined }
  if (!value || typeof value !== "object") return undefined
  const event = value as Record<string, unknown>
  const seq = typeof event.seq === "number" && Number.isSafeInteger(event.seq) ? event.seq : undefined
  const id = typeof event.id === "string" ? event.id : undefined
  if (event.type === "text" && typeof event.text === "string") return { event: { type: "text", text: event.text }, id, seq }
  if (event.type === "tool" && typeof event.name === "string") {
    return { event: { type: "tool", name: event.name, status: String(event.status ?? "unknown"), ...(typeof event.callId === "string" ? { callId: event.callId } : {}) }, id, seq }
  }
  if (event.type === "approval" && typeof event.id === "string") return { event: { type: "approval", id: event.id, action: String(event.action ?? "unknown") }, id, seq }
  if (event.type === "error") return { event: { type: "error", message: String(event.message ?? "agent error"), ...(typeof event.retryable === "boolean" ? { retryable: event.retryable } : {}) }, id, seq }
  if (event.type === "done" && (event.outcome === "succeeded" || event.outcome === "failed" || event.outcome === "interrupted")) {
    return { event: { type: "done", outcome: event.outcome }, id, seq }
  }
  return undefined
}

function parseFrame(raw: string): { id?: string; data: string } | undefined {
  let id: string | undefined
  const data: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue
    if (line.startsWith("id:")) { id = line.slice(3).trim(); continue }
    if (line.startsWith("data:")) { data.push(line.slice(5).trimStart()); continue }
    // event/retry fields are metadata; data frames are JSON.
  }
  if (data.length === 0) return undefined
  return { id, data: data.join("\n") }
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
  private readonly requestImpl: FetchLike
  private readonly timeoutMs: number
  private readonly reconnectAttempts: number
  private readonly reconnectDelayMs: number
  private readonly maxEventBytes: number

  constructor(options: HttpAgentOptions) {
    this.id = options.id ?? "http-protocol"
    this.baseUrl = options.baseUrl.replace(/\/+$/, "")
    this.token = options.token
    this.headers = options.headers ?? {}
    this.requestImpl = options.fetch ?? ((input, init) => fetch(input, init))
    this.timeoutMs = options.timeoutMs ?? 30_000
    this.reconnectAttempts = options.reconnectAttempts ?? 2
    this.reconnectDelayMs = options.reconnectDelayMs ?? 100
    this.maxEventBytes = options.maxEventBytes ?? 4 * 1024 * 1024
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

  private async request(url: string, init: RequestInit = {}) {
    const signal = init.signal ?? AbortSignal.timeout(this.timeoutMs)
    try {
      return await this.requestImpl(url, { ...init, signal })
    } catch (cause) {
      throw providerError({ cause })
    }
  }

  async start(input: AgentStartInput): Promise<AgentSession> {
    const response = await this.request(`${this.baseUrl}/sessions`, {
      method: "POST",
      headers: this.headersFor({ "content-type": "application/json", accept: "application/json" }),
      body: JSON.stringify({ task: input.task, directory: input.directory, context: input.context, model: input.model, idempotencyKey: input.idempotencyKey }),
    })
    const body = await response.text()
    if (!response.ok) throw providerError({ status: response.status, statusText: response.statusText, body, headers: response.headers })
    const id = sessionIDFrom(parseProviderJson(body, response.status))
    let closed = false
    const events = async function* (adapter: HttpAgentAdapter): AsyncIterable<AgentEvent> {
      const seen = new Set<string>()
      let lastSeq = 0
      let lastEventID: string | undefined
      let reconnects = 0
      while (!closed) {
        let stream: Response
        try {
          stream = await adapter.request(`${adapter.baseUrl}/sessions/${encodeURIComponent(id)}/events`, {
            headers: adapter.headersFor({ accept: "text/event-stream", ...(lastEventID ? { "last-event-id": lastEventID } : {}) }),
          })
        } catch (cause) {
          const error = providerError({ cause })
          if (!error.retryable || reconnects >= adapter.reconnectAttempts) throw error
          reconnects++
          await Bun.sleep(adapter.reconnectDelayMs)
          continue
        }
        if (!stream.ok || !stream.body) {
          const error = providerError({ status: stream.status, body: await stream.text().catch(() => ""), headers: stream.headers })
          if (!error.retryable || reconnects >= adapter.reconnectAttempts) throw error
          reconnects++
          await Bun.sleep(adapter.reconnectDelayMs)
          continue
        }
        const reader = stream.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""
        let sawDone = false
        let bytes = 0
        try {
          while (true) {
            const chunk = await reader.read()
            if (chunk.done) break
            bytes += chunk.value.byteLength
            if (bytes > adapter.maxEventBytes) throw new ProviderError("protocol", `agent event stream exceeded ${adapter.maxEventBytes} bytes`, { retryable: false })
            buffer += decoder.decode(chunk.value, { stream: true })
            const frames = buffer.split(/\r?\n\r?\n/)
            buffer = frames.pop() ?? ""
            for (const raw of frames) {
              for (const event of parseFrames(raw, seen, lastSeq)) {
                if (event.id) lastEventID = event.id
                if (event.seq !== undefined) lastSeq = Math.max(lastSeq, event.seq)
                if (event.event.type === "done") sawDone = true
                yield event.event
              }
            }
          }
          if (buffer.trim()) {
            for (const event of parseFrames(buffer, seen, lastSeq)) {
              if (event.id) lastEventID = event.id
              if (event.seq !== undefined) lastSeq = Math.max(lastSeq, event.seq)
              if (event.event.type === "done") sawDone = true
              yield event.event
            }
          }
        } finally {
          reader.releaseLock()
        }
        if (sawDone || closed) return
        if (reconnects >= adapter.reconnectAttempts) {
          yield { type: "error", message: "agent stream ended before a done event", retryable: true }
          return
        }
        reconnects++
        await Bun.sleep(adapter.reconnectDelayMs)
      }
    }
    return {
      id,
      events: () => events(this),
      interrupt: async () => {
        if (closed) return false
        try {
          const result = await this.request(`${this.baseUrl}/sessions/${encodeURIComponent(id)}/interrupt`, { method: "POST", headers: this.headersFor() })
          return result.ok
        } catch {
          return false
        }
      },
      close: async () => {
        closed = true
        await this.request(`${this.baseUrl}/sessions/${encodeURIComponent(id)}/close`, { method: "POST", headers: this.headersFor() }).catch(() => undefined)
      },
    }
  }
}

function* parseFrames(raw: string, seen: Set<string>, lastSeq: number): Iterable<WireEvent> {
  const frame = parseFrame(raw)
  if (!frame) return
  const parsed = parseWire(frame.data)
  if (!parsed) {
    yield { event: { type: "error", message: "malformed SSE event data", retryable: false } }
    return
  }
  if (frame.id && seen.has(frame.id)) return
  if (frame.id) seen.add(frame.id)
  if (parsed.seq !== undefined && parsed.seq <= lastSeq) return
  yield { ...parsed, id: frame.id ?? parsed.id }
}
