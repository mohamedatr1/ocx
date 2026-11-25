import { describe, expect, test } from "bun:test"
import { OcxError } from "./util/errors.js"
import { parseJsonc } from "./util/json.js"
import { validateManifest } from "./update/service.js"
import { languageCode } from "./voice/language.js"
import { parseWav } from "./voice/wav.js"

// Deterministic xorshift32 so failures are reproducible from the printed seed.
function random(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 0x1_0000_0000
  }
}

function bytes(next: () => number, length: number) {
  return Uint8Array.from({ length }, () => Math.floor(next() * 256))
}

function text(next: () => number, length: number) {
  const alphabet = "{}[]\",:abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 \n\t\\/-_."
  return Array.from({ length }, () => alphabet[Math.floor(next() * alphabet.length)]).join("")
}

function safe(run: () => unknown, seed: number) {
  try {
    run()
  } catch (error) {
    if (error instanceof OcxError) return
    throw new Error(`unexpected ${error instanceof Error ? error.name : typeof error} for fuzz seed ${seed}: ${error}`)
  }
}

describe("fuzz boundaries", () => {
  test("random WAV buffers fail as OcxError or parse", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const next = random(seed)
      const buffer = bytes(next, Math.floor(next() * 4096))
      safe(() => parseWav(buffer), seed)
    }
  })

  test("random JSONC text fails as OcxError or parses", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const next = random(seed ^ 0x9e3779b9)
      safe(() => parseJsonc(text(next, Math.floor(next() * 512)), "fuzz.jsonc"), seed)
    }
  })

  test("random update manifests fail as OcxError or validate", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const next = random(seed ^ 0x85ebca6b)
      const value = next() > 0.5 ? text(next, Math.floor(next() * 256)) : { format: "ocx-update-manifest", version: 1, versionName: text(next, 20) }
      safe(() => validateManifest(value), seed)
    }
  })

  test("random language strings never throw", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const next = random(seed ^ 0xc2b2ae35)
      const value = text(next, Math.floor(next() * 64))
      expect(["string", "undefined"]).toContain(typeof languageCode(value))
    }
  })
})
