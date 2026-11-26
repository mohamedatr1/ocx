import { describe, expect, test } from "bun:test"
import { encodeWav, parseWav, preprocess, resample, wavDuration } from "./wav.js"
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

  test("recovers PCM from an unfinalized data chunk", () => {
    const wav = encodeWav(sine(440, 0.1, 16_000, 1))
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    let offset = 12
    let data = -1
    while (offset + 8 <= wav.byteLength) {
      const id = String.fromCharCode(...wav.subarray(offset, offset + 4))
      const size = view.getUint32(offset + 4, true)
      if (id === "data") { data = offset; break }
      offset += 8 + size + (size % 2)
    }
    expect(data).toBeGreaterThan(0)
    view.setUint32(data + 4, 0, true)
    const parsed = parseWav(wav)
    expect(parsed.samples.length).toBeGreaterThan(0)
    view.setUint32(data + 4, 0xffffffff, true)
    expect(parseWav(wav).samples.length).toBe(parsed.samples.length)
  })

  test("rejects non-WAV input", () => {
    expect(() => parseWav(new Uint8Array(64))).toThrow(/RIFF/)
  })

  test("detects silence and removes DC offset", () => {
    const silent = preprocess(new Float32Array(1_600))
    expect(silent.stats.silent).toBe(true)
    expect(silent.stats.gain).toBe(1)

    const offset = preprocess(new Float32Array(1_600).fill(0.5))
    expect(offset.stats.silent).toBe(true)
    expect(Math.max(...offset.samples.map((sample) => Math.abs(sample)))).toBeLessThan(0.0001)
  })

  test("normalises quiet speech only when explicitly requested", () => {
    const quiet = Float32Array.from({ length: 1_600 }, (_, index) => Math.sin(index / 5) * 0.05)
    const raw = preprocess(quiet)
    expect(raw.stats.gain).toBe(1)
    expect(raw.stats.peak).toBeLessThan(0.06)

    const processed = preprocess(quiet, true)
    expect(processed.stats.gain).toBeGreaterThan(1)
    expect(processed.stats.peak).toBeGreaterThan(0.08)
    expect(processed.stats.silent).toBe(false)

    const clipped = Float32Array.from({ length: 1_600 }, (_, index) => (index % 2 === 0 ? 1 : -1))
    expect(preprocess(clipped).stats.clipping).toBeGreaterThan(0.9)
  })

  test("auto gain lifts quiet speech to a safe peak", () => {
    const quiet = Float32Array.from({ length: 1_600 }, (_, index) => Math.sin(index / 5) * 0.02)
    const processed = preprocess(quiet, { autoGain: true, speechRanges: [{ fromMs: 0, toMs: 100 }] })
    expect(processed.stats.gain).toBeGreaterThan(20)
    expect(processed.stats.peak).toBeCloseTo(0.7, 1)
    expect(processed.stats.silent).toBe(false)
  })

  test("auto gain is based on speech ranges, not a loud click elsewhere", () => {
    const samples = Float32Array.from({ length: 16_000 }, (_, index) => (index < 1_600 ? Math.sin(index / 5) * 0.02 : 0))
    samples[8_000] = 0.5
    const processed = preprocess(samples, { autoGain: true, speechRanges: [{ fromMs: 0, toMs: 100 }] })
    expect(processed.stats.gain).toBeGreaterThan(20)
    expect(processed.stats.peak).toBeCloseTo(0.7, 1)
    expect(processed.samples[8_000]).toBe(0)
  })

  test("masks non-speech noise instead of amplifying it", () => {
    const samples = Float32Array.from({ length: 16_000 }, (_, index) =>
      index < 1_600 ? Math.sin(index / 5) * 0.02 : Math.sin(index / 3) * 0.1,
    )
    const processed = preprocess(samples, { autoGain: true, speechRanges: [{ fromMs: 0, toMs: 90 }] })
    expect(processed.samples[8_000]).toBe(0)
    expect(processed.stats.peak).toBeCloseTo(0.7, 1)
  })

  test("attenuates low-frequency rumble", () => {
    const rumble = sine(40, 0.5, 16_000, 1)
    const processed = preprocess(rumble)
    expect(processed.stats.peak).toBeLessThan(0.35)
  })

  test("treats near-digital-silence as silent but not quiet speech", () => {
    const noise = Float32Array.from({ length: 1_600 }, (_, index) => Math.sin(index / 7) * 0.0005)
    expect(preprocess(noise).stats.silent).toBe(true)
    const speech = Float32Array.from({ length: 1_600 }, (_, index) => Math.sin(index / 5) * 0.02)
    expect(preprocess(speech).stats.silent).toBe(false)
  })
})
