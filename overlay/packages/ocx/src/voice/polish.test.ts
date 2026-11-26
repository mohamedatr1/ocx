import { describe, expect, test } from "bun:test"
import { buildPolishPrompt, PolishRejected, technicalTokens, validatePolish } from "./polish.js"

describe("AI transcript polish", () => {
  test("extracts code identifiers, paths, URLs and acronyms", () => {
    const tokens = technicalTokens(
      "open src/auth/login.ts, call validateUser, use API OCX and https://example.com/x at 2026",
    )
    expect(tokens).toContain("src/auth/login.ts")
    expect(tokens).toContain("validateUser")
    expect(tokens).toContain("API")
    expect(tokens).toContain("OCX")
    expect(tokens).toContain("https://example.com/x")
    expect(tokens).toContain("2026")
  })

  test("builds a constrained prompt with required tokens", () => {
    const prompt = buildPolishPrompt("افتح src/app.ts في OCX", "ar", ["src/app.ts", "OCX"])
    expect(prompt).toContain("Return only the corrected transcript")
    expect(prompt).toContain("src/app.ts")
    expect(prompt).toContain("OCX")
    expect(prompt).toContain("Do not translate")
    expect(prompt).toContain("TRANSCRIPT:")
  })

  test("accepts a clean rewrite and strips fences and labels", () => {
    expect(validatePolish("مرحباً OCX", "```\nالنص المصحح: \"مرحباً، OCX\"\n```", ["OCX"])).toBe("مرحباً، OCX")
    expect(validatePolish("hello world", "Hello world.", [])).toBe("Hello world.")
  })

  test("rejects lost technical terms, refusals, notes and translations", () => {
    expect(() => validatePolish("استخدم OCX", "استخدم النظام", ["OCX"])).toThrow(PolishRejected)
    expect(() => validatePolish("hello", "I cannot help with that", [])).toThrow(/refused|commentary/)
    expect(() => validatePolish("hello", "Here is the corrected text: hello", [])).toThrow(/commentary/)
    expect(() => validatePolish("مرحباً هذا اختبار", "Hello, this is a test", [])).toThrow(/translated/)
    expect(() => validatePolish("hello", "- one\n- two", [])).toThrow(/formatted notes/)
  })

  test("rejects empty and implausibly long output", () => {
    expect(() => validatePolish("hello", " ", [])).toThrow(/empty/)
    expect(() => validatePolish("short", "x".repeat(2_000), [])).toThrow(/too long/)
  })
})
