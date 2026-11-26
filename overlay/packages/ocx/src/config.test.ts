import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { loadConfig, saveConfig, updateConfig, validateConfig } from "./config.js"
import { resolvePaths } from "./paths.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-config-"))
const paths = resolvePaths({ OCX_DATA_DIR: path.join(root, "data"), OCX_CONFIG_DIR: path.join(root, "config") }, root)

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("OCX config", () => {
  test("returns defaults when the file is missing", async () => {
    const loaded = await loadConfig(paths)
    expect(loaded.exists).toBe(false)
    expect(loaded.config.memory.enabled).toBe(false)
    expect(loaded.config.voice.language).toBe("auto")
    expect(loaded.config.voice.profile).toBe("balanced")
    expect(loaded.config.voice.vad).toBe(false)
    expect(loaded.config.voice.vadMinSeconds).toBe(30)
    expect(loaded.config.voice.normalize).toBe(false)
    expect(loaded.config.voice.autoGain).toBe(true)
    expect(loaded.config.voice.developerVocabulary).toBe(true)
    expect(loaded.config.voice.mixedLanguage).toBe(true)
    expect(loaded.config.voice.decode).toBe("balanced")
    expect(loaded.config.voice.transliterations).toEqual({})
    expect(loaded.config.voice.vocabulary).toEqual([])
    expect(loaded.config.voice.polish).toBe("off")
    expect(loaded.config.voice.polishModel).toBeUndefined()
    expect(loaded.config.update.requireSignature).toBe(true)
  })

  test("validates partial config and preserves defaults", () => {
    const config = validateConfig({ memory: { enabled: true }, voice: { language: "ar" } }, "test")
    expect(config.memory.enabled).toBe(true)
    expect(config.voice.language).toBe("ar")
    expect(config.index.maxFileBytes).toBeGreaterThan(0)
    expect(validateConfig({ update: { requireSignature: false } }, "test").update.requireSignature).toBe(false)
  })

  test("rejects invalid values with a clear error", () => {
    expect(validateConfig({ voice: { language: "de" } }, "test").voice.language).toBe("de")
    expect(() => validateConfig({ voice: { language: "not-a-language" } }, "test")).toThrow(/voice\.language/)
    expect(() => validateConfig({ voice: { profile: "turbo" } }, "test")).toThrow(/voice\.profile/)
    expect(() => validateConfig({ voice: { vad: "yes" } }, "test")).toThrow(/voice\.vad/)
    expect(() => validateConfig({ voice: { vocabulary: "TypeScript" } }, "test")).toThrow(/voice\.vocabulary/)
    expect(() => validateConfig({ voice: { normalize: "yes" } }, "test")).toThrow(/voice\.normalize/)
    expect(() => validateConfig({ voice: { autoGain: "yes" } }, "test")).toThrow(/voice\.autoGain/)
    expect(() => validateConfig({ voice: { mixedLanguage: "yes" } }, "test")).toThrow(/voice\.mixedLanguage/)
    expect(() => validateConfig({ voice: { transliterations: { тайп: 1 } } }, "test")).toThrow(/voice\.transliterations/)
    expect(() => validateConfig({ voice: { decode: "turbo" } }, "test")).toThrow(/voice\.decode/)
    expect(() => validateConfig({ voice: { polish: "cloud" } }, "test")).toThrow(/voice\.polish/)
    expect(() => validateConfig({ voice: { polishModel: { providerID: "p" } } }, "test")).toThrow(/voice\.polishModel\.id/)
    expect(validateConfig({ voice: { polish: "ai", polishModel: { providerID: "p", id: "m" } } }, "test").voice.polish).toBe("ai")
    expect(() => validateConfig({ index: { maxFiles: -1 } }, "test")).toThrow(/index\.maxFiles/)
    expect(() => validateConfig({ memory: { enabled: "yes" } }, "test")).toThrow(/memory\.enabled/)
  })

  test("saves, loads and updates JSONC while preserving comments", async () => {
    fs.mkdirSync(paths.config, { recursive: true })
    fs.writeFileSync(path.join(paths.config, "ocx.jsonc"), '{\n  // comment\n  "memory": { "enabled": true }\n}\n')
    const loaded = await loadConfig(paths)
    expect(loaded.config.memory.enabled).toBe(true)
    await updateConfig(paths, (config) => ({ ...config, security: { ...config.security, profile: "conservative" } }))
    const text = fs.readFileSync(path.join(paths.config, "ocx.jsonc"), "utf8")
    expect(text).toContain("// comment")
    expect((await loadConfig(paths)).config.security.profile).toBe("conservative")
  })

  test("writes a full config atomically", async () => {
    const target = await saveConfig(paths, validateConfig({ memory: { enabled: true } }, "test"))
    expect(fs.existsSync(target)).toBe(true)
    expect(JSON.parse(fs.readFileSync(target, "utf8")).schemaVersion).toBe(1)
  })
})
