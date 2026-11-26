import { describe, expect, test } from "bun:test"
import { combinedConfidence, isLowConfidence, tokenConfidence } from "./confidence.js"

describe("transcript confidence", () => {
  test("averages word-token probabilities and ignores special tokens", () => {
    expect(
      tokenConfidence([
        { text: "[_BEG_]", p: 0.1 },
        { text: "Open", p: 0.9 },
        { text: " file", p: 0.7 },
        { text: ".", p: 0.2 },
      ]),
    ).toBeCloseTo(0.8)
    expect(tokenConfidence(undefined)).toBeUndefined()
    expect(tokenConfidence([{ text: "[_BEG_]", p: 0.1 }])).toBeUndefined()
  })

  test("drops only multi-word low-confidence segments", () => {
    expect(isLowConfidence({ text: "سيء سيعمل", confidence: 0.2 })).toBe(true)
    expect(isLowConfidence({ text: "سيء", confidence: 0.2 })).toBe(false)
    expect(isLowConfidence({ text: "نص واضح", confidence: 0.6 })).toBe(false)
    expect(isLowConfidence({ text: "بدون ثقة" })).toBe(false)
  })

  test("weights combined confidence by word count", () => {
    expect(
      combinedConfidence([
        { text: "one two three four", confidence: 0.5 },
        { text: "five", confidence: 1 },
      ]),
    ).toBeCloseTo(0.6)
    expect(combinedConfidence([{ text: "no confidence" }])).toBeUndefined()
  })
})
