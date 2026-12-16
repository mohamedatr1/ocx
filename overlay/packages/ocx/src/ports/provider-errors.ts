export const PROVIDER_ERROR_KINDS = ["auth", "rate-limit", "context-overflow", "unavailable", "timeout", "protocol", "aborted", "unknown"] as const
export type ProviderErrorKind = (typeof PROVIDER_ERROR_KINDS)[number]

export class ProviderError extends Error {
  constructor(
    readonly kind: ProviderErrorKind,
    message: string,
    readonly options: { readonly status?: number; readonly retryable?: boolean; readonly retryAfterMs?: number; readonly cause?: unknown } = {},
  ) {
    super(message)
    this.name = "ProviderError"
  }

  get retryable() {
    return this.options.retryable ?? (this.kind === "rate-limit" || this.kind === "unavailable" || this.kind === "timeout")
  }

  get retryAfterMs() {
    return this.options.retryAfterMs
  }
}

export function providerError(input: {
  readonly status?: number
  readonly statusText?: string
  readonly body?: string
  readonly headers?: Headers
  readonly cause?: unknown
}): ProviderError {
  const status = input.status
  const body = (input.body ?? "").slice(0, 4_000)
  if (input.cause instanceof ProviderError) return input.cause
  const causeName = input.cause instanceof Error ? input.cause.name : ""
  if (causeName === "AbortError" || causeName === "TimeoutError") {
    return new ProviderError("timeout", "provider request timed out", { retryable: true, cause: input.cause })
  }
  if (status === 401 || status === 403) return new ProviderError("auth", `provider authentication failed (${status})`, { status, retryable: false })
  if (status === 429) return new ProviderError("rate-limit", `provider rate limit (429)`, { status, retryable: true, retryAfterMs: retryAfter(input.headers) })
  if (status === 408 || status === 425) return new ProviderError("timeout", `provider request timed out (${status})`, { status, retryable: true })
  if (/context[_ ]?(?:length|window)|maximum context|too many tokens|token limit/i.test(body)) {
    return new ProviderError("context-overflow", "provider rejected the request because the context was too large", { status, retryable: false })
  }
  if (status !== undefined && status >= 500) return new ProviderError("unavailable", `provider unavailable (${status})`, { status, retryable: true })
  if (status === 204) return new ProviderError("protocol", "provider returned 204 with no body", { status, retryable: false })
  if (status !== undefined && status >= 400) return new ProviderError("unknown", `provider rejected the request (${status})`, { status, retryable: false })
  return new ProviderError("protocol", `provider protocol error${status ? ` (${status})` : ""}`, { status, retryable: false, cause: input.cause })
}

/** Parse a provider response body without treating empty/malformed data as success. */
export function parseProviderJson(body: string, status?: number): unknown {
  if (!body.trim()) throw providerError({ status: status ?? 204, body })
  try {
    return JSON.parse(body)
  } catch {
    throw new ProviderError("protocol", "provider returned malformed JSON", { status, retryable: false })
  }
}

export function sessionIDFrom(value: unknown): string {
  if (!value || typeof value !== "object" || !("id" in value) || typeof (value as { id?: unknown }).id !== "string") {
    throw new ProviderError("protocol", "provider returned no session id", { retryable: false })
  }
  const id = (value as { id: string }).id
  if (id.length < 2 || id.length > 200) throw new ProviderError("protocol", "provider returned an invalid session id", { retryable: false })
  return id
}

export function retryAfter(headers?: Headers) {
  const raw = headers?.get("retry-after")
  if (!raw) return undefined
  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(60_000, seconds * 1_000)
  const at = Date.parse(raw)
  return Number.isFinite(at) ? Math.max(0, Math.min(60_000, at - Date.now())) : undefined
}
