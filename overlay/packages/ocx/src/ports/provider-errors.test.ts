import { expect, test } from "bun:test"
import { parseProviderJson, providerError, ProviderError, retryAfter } from "./provider-errors.js"

test("normalizes auth, rate limit, context overflow, empty and malformed responses", () => {
  expect(providerError({ status: 401 }).kind).toBe("auth")
  expect(providerError({ status: 429, headers: new Headers({ "retry-after": "2" }) }).retryAfterMs).toBe(2_000)
  expect(providerError({ status: 400, body: "maximum context length exceeded" }).kind).toBe("context-overflow")
  expect(providerError({ status: 204 }).kind).toBe("protocol")
  expect(providerError({ status: 503 }).retryable).toBe(true)
  expect(providerError({ status: 408 })).toMatchObject({ kind: "timeout", retryable: true })
  expect(providerError({ status: 425 })).toMatchObject({ kind: "timeout", retryable: true })
  expect(() => parseProviderJson("")).toThrow(ProviderError)
  expect(() => parseProviderJson("{not json")).toThrow(/malformed JSON/)
  expect(retryAfter(new Headers({ "retry-after": "1" }))).toBe(1_000)
  const timeout = new Error("timed out")
  timeout.name = "TimeoutError"
  expect(providerError({ cause: timeout })).toMatchObject({ kind: "timeout", retryable: true })
})
