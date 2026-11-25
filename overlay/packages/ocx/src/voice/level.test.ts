import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { readAudioLevel } from "./level.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-level-"))
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

function wav(samples: Int16Array) {
  const buffer = Buffer.alloc(44 + samples.length * 2)
  buffer.write("RIFF", 0)
  buffer.writeUInt32LE(36 + samples.length * 2, 4)
  buffer.write("WAVEfmt ", 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(16_000, 24)
  buffer.writeUInt32LE(32_000, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write("data", 36)
  buffer.writeUInt32LE(samples.length * 2, 40)
  for (let index = 0; index < samples.length; index++) buffer.writeInt16LE(samples[index] ?? 0, 44 + index * 2)
  return buffer
}

describe("live audio level", () => {
  test("silence is zero and speech-like amplitude is visible", () => {
    const silent = path.join(root, "silent.wav")
    fs.writeFileSync(silent, wav(new Int16Array(3_200)))
    expect(readAudioLevel(silent)).toBe(0)

    const voiced = path.join(root, "voiced.wav")
    fs.writeFileSync(voiced, wav(Int16Array.from({ length: 3_200 }, (_, index) => Math.round(8_000 * Math.sin(index / 5)))))
    const level = readAudioLevel(voiced)
    expect(level).toBeGreaterThan(0.5)
    expect(level).toBeLessThanOrEqual(1)
  })

  test("missing files and headers do not throw", () => {
    expect(readAudioLevel(path.join(root, "missing.wav"))).toBe(0)
    const empty = path.join(root, "empty.wav")
    fs.writeFileSync(empty, Buffer.alloc(20))
    expect(readAudioLevel(empty)).toBe(0)
  })
})
