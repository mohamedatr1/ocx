import { describe, expect, test } from "bun:test"
import { applySuggestions, suggestCorrections } from "./codeaware.js"

describe("code-aware transcript suggestions", () => {
  test("suggests near matches without touching URLs or paths", () => {
    const transcript = "call getUser and parsePortt then open https://example.com/getUser and ./src/getUser.ts"
    const suggestions = suggestCorrections(transcript, ["getUser", "parsePort", "loadConfig"])
    expect(suggestions.some((item) => item.from === "parsePortt" && item.to === "parsePort")).toBe(true)
    expect(suggestions.some((item) => item.from === "getUser")).toBe(false)
    expect(suggestions.some((item) => item.from.includes("https"))).toBe(false)
  })

  test("never applies changes unless explicitly requested", () => {
    const transcript = "use parsePortt"
    const suggestions = suggestCorrections(transcript, ["parsePort"])
    expect(transcript).toBe("use parsePortt")
    expect(applySuggestions(transcript, suggestions)).toBe("use parsePort")
  })
})
