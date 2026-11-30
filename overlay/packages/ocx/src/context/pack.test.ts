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

  test("preserves mandatory requirements and reports an incomplete pack", () => {
    const packed = packContext([
      { id: "index", source: "index", text: "x".repeat(400), score: 100 },
      { id: "security", source: "task", kind: "security", mandatory: true, text: "never print secrets", score: 0 },
      { id: "tests", source: "task", kind: "test", mandatory: true, text: "run bun test", score: 0 },
    ], { budgetTokens: 20 })
    expect(packed.items.map((item) => item.id)).toEqual(["security", "tests"])
    expect(packed.complete).toBe(true)
    expect(packed.omitted).toBe(1)
  })

  test("refuses to report completeness when a mandatory item does not fit", () => {
    const packed = packContext([
      { id: "security", source: "task", kind: "security", mandatory: true, text: "y".repeat(400) },
    ], { budgetTokens: 5 })
    expect(packed.complete).toBe(false)
    expect(packed.mandatoryOmitted).toBe(1)
    expect(packed.items).toHaveLength(0)
  })

  test("token estimates are explicit", () => {
    expect(estimateTokens("12345")).toBe(2)
  })
})
