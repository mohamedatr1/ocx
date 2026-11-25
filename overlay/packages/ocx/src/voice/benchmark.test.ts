import { describe, expect, test } from "bun:test"
import {
  characterErrorRate,
  identifierAccuracy,
  normalizeText,
  summarize,
  wordErrorRate,
  type BenchmarkSampleResult,
} from "./benchmark.js"

function result(overrides: Partial<BenchmarkSampleResult>): BenchmarkSampleResult {
  return {
    id: "sample",
    language: "en",
    category: "general",
    reference: "hello world",
    hypothesis: "hello world",
    wer: 0,
    cer: 0,
    identifierAccuracy: 1,
    latencyMs: 100,
    audioMs: 1000,
    ...overrides,
  }
}

describe("voice benchmark scoring", () => {
  test("normalises case and punctuation", () => {
    expect(normalizeText("Hello, WORLD!")).toBe("hello world")
    expect(wordErrorRate("Hello, world.", "hello world")).toBe(0)
  })

  test("computes word and character error rates", () => {
    expect(wordErrorRate("one two", "one three")).toBe(0.5)
    expect(characterErrorRate("abcd", "abxd")).toBe(0.25)
  })

  test("measures exact technical identifier preservation", () => {
    const reference = "open src/auth/login.ts and call validateUser() with TypeScript"
    expect(identifierAccuracy(reference, reference)).toBe(1)
    expect(identifierAccuracy(reference, "open src/auth/login.ts and call validateUser with TypeScript")).toBeLessThan(1)
  })

  test("aggregates by language and category", () => {
    const summary = summarize([
      result({ id: "a", language: "en", wer: 0, cer: 0 }),
      result({ id: "b", language: "fr", wer: 0.5, cer: 0.25 }),
    ])
    expect(summary.overall.samples).toBe(2)
    expect(summary.overall.wer).toBe(0.25)
    expect(summary.byLanguage.en.wer).toBe(0)
    expect(summary.byLanguage.fr.wer).toBe(0.5)
  })
})
