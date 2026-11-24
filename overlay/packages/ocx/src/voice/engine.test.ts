import { describe, expect, test } from "bun:test"
import { engineAsset, WHISPER_ENGINES } from "./engine.js"

describe("whisper.cpp engine manifest", () => {
  test("pins HTTPS, size and SHA-256 for supported platforms", () => {
    expect(WHISPER_ENGINES.length).toBeGreaterThan(0)
    for (const asset of WHISPER_ENGINES) {
      expect(asset.url.startsWith("https://github.com/ggml-org/whisper.cpp/releases/download/")).toBe(true)
      expect(asset.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(asset.size).toBeGreaterThan(1_000_000)
      expect(["zip", "tar.gz"]).toContain(asset.archive)
    }
  })

  test("selects the host asset only when supported", () => {
    expect(engineAsset("win32-x64")?.binary).toBe("whisper-cli.exe")
    expect(engineAsset("linux-x64")?.binary).toBe("whisper-cli")
    expect(engineAsset("darwin-arm64")).toBeUndefined()
  })
})
