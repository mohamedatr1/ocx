import { describe, expect, test } from "bun:test"
import { VOICE_MODELS } from "./models.js"

describe("voice model manifest", () => {
  test("every model has a pinned https URL, size and SHA-256", () => {
    expect(VOICE_MODELS.length).toBeGreaterThan(0)
    for (const model of VOICE_MODELS) {
      expect(model.url.startsWith("https://")).toBe(true)
      expect(model.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(model.size).toBeGreaterThan(1_000_000)
      expect(model.license).toMatch(/MIT|Apache-2\.0/)
    }
  })
})
