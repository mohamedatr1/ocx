import { expect, test } from "bun:test"
import { ContextCache, estimateTokens, TokenLedger } from "./tokenizer.js"

test("provider profiles stay conservative and expose their basis", () => {
  const claude = estimateTokens("hello world", "anthropic", "claude")
  const unknown = estimateTokens("hello world", "custom")
  expect(claude.profile.charsPerToken).toBe(3.6)
  expect(claude.basis).toContain("conservative")
  expect(unknown.profile.source).toBe("conservative-estimate")
  expect(unknown.tokens).toBeGreaterThan(0)
})

test("token ledger records input/output/cached/reasoning and cost", () => {
  const ledger = new TokenLedger()
  ledger.add({ input: 100, output: 20, cached: 40, costUsd: 0.002 })
  const snapshot = ledger.snapshot()
  expect(snapshot.tasks).toBe(1)
  expect(snapshot.input).toBe(100)
  expect(snapshot.cached).toBe(40)
  expect(snapshot.output).toBe(20)
  expect(snapshot.costUsd).toBeCloseTo(0.002)
})

test("context cache is LRU and reports hit rate", () => {
  const cache = new ContextCache<string>(2)
  cache.set("a", "A")
  cache.set("b", "B")
  expect(cache.get("a")).toBe("A")
  cache.set("c", "C")
  expect(cache.get("b")).toBeUndefined()
  expect(cache.get("a")).toBe("A")
  expect(cache.stats().evictions).toBe(1)
  expect(cache.stats().hitRate).toBeGreaterThan(0)
})
