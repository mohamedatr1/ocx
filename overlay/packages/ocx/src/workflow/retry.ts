export type FailureClass = "transient" | "permanent" | "cancelled"

export type RetryPolicy = {
  readonly maxAttempts: number
  readonly baseDelayMs: number
  readonly maxDelayMs: number
  readonly jitterRatio?: number
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = { maxAttempts: 3, baseDelayMs: 500, maxDelayMs: 30_000, jitterRatio: 0.2 }

/** Classify only well-known transient failures; everything else is permanent. */
export function classifyFailure(error: unknown): FailureClass {
  if (error instanceof Error && error.name === "TimeoutError") return "transient"
  if (error instanceof Error && error.name === "AbortError") return "cancelled"
  const message = error instanceof Error ? error.message : String(error)
  const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : ""
  const status = error && typeof error === "object" && "status" in error ? Number((error as { status?: unknown }).status) : 0
  if (/abort|cancelled|canceled|interrupted/i.test(message)) return "cancelled"
  if (status === 408 || status === 425 || status === 429 || status >= 500) return "transient"
  if (["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EAI_AGAIN", "EPIPE", "ENETUNREACH"].includes(code)) return "transient"
  if (/\b(?:timed? ?out|timeout|rate limit|too many requests|temporar(?:il)?y|try again|unavailable|connection reset|socket hang up|ENETUNREACH)\b/i.test(message)) return "transient"
  return "permanent"
}

export function backoffDelay(attempt: number, policy: RetryPolicy = DEFAULT_RETRY_POLICY, random: () => number = Math.random): number {
  const exponent = Math.max(0, attempt - 1)
  const base = Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** exponent)
  const ratio = Math.max(0, Math.min(1, policy.jitterRatio ?? 0))
  return Math.max(0, Math.round(base * (1 - ratio) + base * ratio * random()))
}

export type RetryResult<T> = {
  readonly value: T
  readonly attempts: number
}

/**
 * Retry a transient operation with bounded exponential backoff and jitter.
 * Permanent failures and cancellation are never retried. The signal is checked
 * before every attempt and while sleeping.
 */
export async function retryOperation<T>(
  operation: (attempt: number) => Promise<T>,
  options: {
    readonly policy?: RetryPolicy
    readonly signal?: AbortSignal
    readonly random?: () => number
    readonly sleep?: (ms: number, signal?: AbortSignal) => Promise<void>
    readonly onRetry?: (input: { attempt: number; error: unknown; classification: FailureClass; delayMs: number }) => void
    /** Defaults to true for backwards-compatible read-only operations. */
    readonly idempotent?: boolean
  } = {},
): Promise<RetryResult<T>> {
  const policy = options.policy ?? DEFAULT_RETRY_POLICY
  const sleep = options.sleep ?? ((ms, signal) => sleepWithSignal(ms, signal))
  for (let attempt = 1; attempt <= policy.maxAttempts; attempt++) {
    if (options.signal?.aborted) throw abortError()
    try {
      return { value: await operation(attempt), attempts: attempt }
    } catch (error) {
      const classification = classifyFailure(error)
      if (classification === "transient" && options.idempotent === false) {
        throw new Error(`automatic retry refused for non-idempotent operation: ${error instanceof Error ? error.message : String(error)}`)
      }
      if (classification !== "transient" || attempt >= policy.maxAttempts) throw error
      const delayMs = backoffDelay(attempt, policy, options.random)
      options.onRetry?.({ attempt, error, classification, delayMs })
      await sleep(delayMs, options.signal)
    }
  }
  throw new Error("retry operation exhausted")
}

export function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortError())
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

function abortError() {
  const error = new Error("operation cancelled")
  error.name = "AbortError"
  return error
}
