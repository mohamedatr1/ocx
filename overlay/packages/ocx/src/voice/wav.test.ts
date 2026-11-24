import { describe, expect, test } from "bun:test"
import { encodeWav, parseWav, resample, wavDuration } from "./wav.js"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

function sine(frequency: number, seconds: number, rate: number, channels: number) {
  const frames = Math.round(seconds * rate)
  const samples = new Float32Array(frames)
  for (let index = 0; index < frames; index++) samples[index] = Math.sin((2 * Math.PI * frequency * index) / rate) * 0.5
  if (channels === 1) return samples
  const stereo = new Float32Array(frames * channels)
  for (let index = 0; index < frames; index++) {
    stereo[index * channels] = samples[index] ?? 0
    stereo[index * channels + 1] = samples[index] ?? 0
  }
  return stereo
}

describe("WAV handling", () => {
  test("round-trips mono 16-bit PCM", () => {
    const samples = sine(440, 0.25, 16_000, 1)
    const wav = encodeWav(samples)
    const parsed = parseWav(wav)
    expect(parsed.sampleRate).toBe(16_000)
    expect(parsed.channels).toBe(1)
    expect(parsed.samples.length).toBe(samples.length)
    expect(parsed.samples[100]).toBeCloseTo(samples[100] ?? 0, 2)
  })

  test("resamples 48k to 16k with expected length", () => {
    const samples = sine(440, 0.1, 48_000, 1)
    const output = resample(samples, 48_000)
    expect(output.length).toBe(1_600)
  })

  test("reports duration", () => {
    const file = path.join(os.tmpdir(), `ocx-wav-${process.pid}.wav`)
    fs.writeFileSync(file, encodeWav(sine(440, 0.5, 16_000, 1)))
    expect(wavDuration(file)).toBe(500)
    fs.rmSync(file, { force: true })
  })

  test("rejects non-WAV input", () => {
    expect(() => parseWav(new Uint8Array(64))).toThrow(/RIFF/)
  })
})
