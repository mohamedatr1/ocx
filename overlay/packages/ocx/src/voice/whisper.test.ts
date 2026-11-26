import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import { cleanTranscript, resolveModel, transcribe, transcriptWarning } from "./whisper.js"
import { encodeWav } from "./wav.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-whisper-"))
const paths = resolvePaths({ OCX_DATA_DIR: path.join(root, "data"), OCX_CONFIG_DIR: path.join(root, "config") }, root)
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("model selection", () => {
  test("an explicit model overrides the configured path", () => {
    fs.mkdirSync(paths.models, { recursive: true })
    const base = path.join(paths.models, "ggml-base.bin")
    const small = path.join(paths.models, "ggml-small.bin")
    fs.writeFileSync(base, "base")
    fs.writeFileSync(small, "small")
    expect(resolveModel(paths, base, "small")?.id).toBe("small")
    expect(resolveModel(paths, base)?.path).toBe(base)
  })

  test("an explicit missing model does not silently fall back", () => {
    expect(resolveModel(paths, undefined, "tiny")).toBeUndefined()
  })

  test("removes temporary audio on the silent early-return path", async () => {
    const input = path.join(root, "silent.wav")
    fs.writeFileSync(input, encodeWav(new Float32Array(16_000)))
    const result = await transcribe({
      paths,
      audio: input,
      engine: { path: "missing-engine", source: "test" } as never,
      model: { id: "base", path: "missing-model", size: 0, license: "MIT" } as never,
      language: "en",
      autoGain: true,
      timeoutMs: 1_000,
    })
    expect(result.text).toBe("")
    expect(fs.readdirSync(paths.tmp).filter((name) => name.startsWith("whisper-"))).toEqual([])
  })

  test("removes non-speech tags and leaves real speech", () => {
    expect(cleanTranscript("[Music]")).toBe("")
    expect(cleanTranscript("(audience applauding)")).toBe("")
    expect(cleanTranscript("[BLANK_AUDIO]  Hello   world. [Pause] (laughter)")).toBe("Hello world.")
  })

  test("rejects transcripts that are too long for the detected speech", () => {
    const rambling = Array.from({ length: 30 }, (_, index) => `word${index}`).join(" ")
    expect(transcriptWarning(rambling, 1_000)).toContain("not plausible")
    expect(
      transcriptWarning("Open the file src/auth/login.ts and call validateUser before running git checkout.", 6_400),
    ).toBeUndefined()
  })

  test("rejects repeated decoding loops", () => {
    const loop = "please subscribe to the channel ".repeat(3)
    expect(transcriptWarning(loop, 5_000)).toContain("repeated")
  })

  test("rejects known Arabic and English subtitle boilerplate", () => {
    expect(transcriptWarning("شكراً لمشاهدة الفيديو", 5_000)).toContain("boilerplate")
    expect(transcriptWarning("Thank you for watching!", 5_000)).toContain("boilerplate")
    expect(transcriptWarning("شكراً، الآن افتح الملف", 5_000)).toBeUndefined()
  })
})
