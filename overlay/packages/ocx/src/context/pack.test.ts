import { describe, expect, test } from "bun:test"
import { estimateTokens, packContext } from "./pack.js"

describe("context packing", () => {
  test("deduplicates and respects the token budget", () => {
    const items = [
      { id: "a", source: "index", text: "a".repeat(400), score: 2 },
      { id: "b", source: "memory", text: "a".repeat(400), score: 1 },
      { id: "c", source: "index", text: "b".repeat(400), score: 0 },
    ]
    const packed = packContext(items, { budgetTokens: 120 })
    expect(packed.items).toHaveLength(1)
    expect(packed.duplicates).toBe(1)
    expect(packed.omitted).toBe(1)
    expect(packed.tokens).toBeLessThanOrEqual(120)
  })

  test("cache key is stable for the same packed set", () => {
    const items = [{ id: "a", source: "index", text: "same" }]
    expect(packContext(items, { budgetTokens: 100 }).cacheKey).toBe(packContext(items, { budgetTokens: 100 }).cacheKey)
    expect(packContext(items, { budgetTokens: 101 }).cacheKey).not.toBe(packContext(items, { budgetTokens: 100 }).cacheKey)
  })

  test("token estimates are explicit", () => {
    expect(estimateTokens("12345")).toBe(2)
  })
})
