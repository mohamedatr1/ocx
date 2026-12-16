import { describe, expect, test } from "bun:test"
import { backoffDelay, classifyFailure, retryOperation } from "./retry.js"

describe("retry policy", () => {
  test("classifies transient and permanent failures", () => {
    expect(classifyFailure(new Error("timeout"))).toBe("transient")
    expect(classifyFailure(Object.assign(new Error("busy"), { status: 429 }))).toBe("transient")
    expect(classifyFailure(Object.assign(new Error("reset"), { code: "ECONNRESET" }))).toBe("transient")
    expect(classifyFailure(new Error("invalid input"))).toBe("permanent")
    expect(classifyFailure(Object.assign(new Error("bad request"), { status: 400 }))).toBe("permanent")
    const aborted = new Error("cancelled")
    aborted.name = "AbortError"
    expect(classifyFailure(aborted)).toBe("cancelled")
    const timedOut = new Error("request deadline exceeded")
    timedOut.name = "TimeoutError"
    expect(classifyFailure(timedOut)).toBe("transient")
  })

  test("backs off exponentially with bounded deterministic jitter", () => {
    const policy = { maxAttempts: 5, baseDelayMs: 100, maxDelayMs: 300, jitterRatio: 0.5 }
    expect(backoffDelay(1, policy, () => 0)).toBe(50)
    expect(backoffDelay(2, policy, () => 0)).toBe(100)
    expect(backoffDelay(5, policy, () => 0)).toBe(150)
    expect(backoffDelay(5, policy, () => 1)).toBe(300)
  })

  test("retries transient failures and stops on permanent failures", async () => {
    let calls = 0
    const retried = await retryOperation(async () => {
      calls++
      if (calls < 3) throw new Error("timed out")
      return "ok"
    }, { random: () => 0, sleep: async () => {}, policy: { maxAttempts: 3, baseDelayMs: 1, maxDelayMs: 2 } })
    expect(retried).toEqual({ value: "ok", attempts: 3 })

    calls = 0
    await expect(retryOperation(async () => {
      calls++
      throw new Error("invalid input")
    }, { sleep: async () => {} })).rejects.toThrow("invalid input")
    expect(calls).toBe(1)
  })

  test("cancels before the next attempt", async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(retryOperation(async () => "never", { signal: controller.signal })).rejects.toThrow("cancelled")
  })
})
