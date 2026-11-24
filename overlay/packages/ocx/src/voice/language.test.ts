import { describe, expect, test } from "bun:test"
import { languageCode } from "./language.js"

describe("voice language selection", () => {
  test("accepts every two- and three-letter Whisper code", () => {
    expect(languageCode("en")).toBe("en")
    expect(languageCode("de")).toBe("de")
    expect(languageCode("yue")).toBe("yue")
    expect(languageCode("auto")).toBe("auto")
  })

  test("maps common language names", () => {
    expect(languageCode("German")).toBe("de")
    expect(languageCode("Brazilian Portuguese")).toBeUndefined()
    expect(languageCode("portuguese")).toBe("pt")
  })

  test("rejects free-form text", () => {
    expect(languageCode("not a language")).toBeUndefined()
    expect(languageCode("")).toBeUndefined()
  })
})
