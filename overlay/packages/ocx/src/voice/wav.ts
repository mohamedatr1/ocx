import fs from "node:fs"
import { OcxError } from "../util/errors.js"
import { run, which } from "../util/process.js"

export const WHISPER_RATE = 16_000

export type WavData = {
  readonly sampleRate: number
  readonly channels: number
  readonly bitsPerSample: number
  readonly format: number
  readonly samples: Float32Array
}

export type AudioStats = {
  readonly peak: number
  readonly rms: number
  readonly clipping: number
  readonly silent: boolean
  readonly gain: number
}

export type SpeechRange = {
  readonly fromMs: number
  readonly toMs: number
}

export type PreprocessOptions = {
  readonly normalize?: boolean
  readonly autoGain?: boolean
  readonly speechRanges?: readonly SpeechRange[]
  readonly maskNonSpeech?: boolean
  readonly sampleRate?: number
}

const AUTO_GAIN_TARGET = 0.7
const AUTO_GAIN_LIMIT = 40
const SPEECH_PAD_MS = 120
const SPEECH_MERGE_MS = 250

// Removes DC offset, reports clipping, and can normalise speech to a safe peak.
// Automatic gain is speech-region aware; the legacy normalize flag applies the
// old capped +6 dB boost when automatic gain is disabled.
export function preprocess(samples: Float32Array, options: boolean | PreprocessOptions = false) {
  const settings = typeof options === "boolean" ? { normalize: options } : options
  const sampleRate = settings.sampleRate ?? 16_000
  const stats = (peak: number, rms: number, clipping: number, silent: boolean, gain: number): AudioStats => ({
    peak,
    rms,
    clipping,
    silent,
    gain,
  })
  if (samples.length === 0) return { samples, stats: stats(0, 0, 0, true, 1) }
  let sum = 0
  for (const sample of samples) sum += sample
  const mean = sum / samples.length
  let clipped = 0
  for (let index = 0; index < samples.length; index++) {
    const value = (samples[index] ?? 0) - mean
    if (Math.abs(value) >= 0.999) clipped++
    samples[index] = value
  }
  if (sampleRate > 0) {
    const alpha = 1 / (1 + (2 * Math.PI * 80) / sampleRate)
    let previousInput = 0
    let previousOutput = 0
    for (let index = 0; index < samples.length; index++) {
      const input = samples[index] ?? 0
      const output = alpha * (previousOutput + input - previousInput)
      samples[index] = output
      previousInput = input
      previousOutput = output
    }
  }

  const ranges = settings.speechRanges?.length
    ? mergeRanges(
        settings.speechRanges.map((range) => ({
          from: Math.max(0, Math.min(samples.length, Math.round(((range.fromMs - SPEECH_PAD_MS) / 1000) * sampleRate))),
          to: Math.max(0, Math.min(samples.length, Math.round(((range.toMs + SPEECH_PAD_MS) / 1000) * sampleRate))),
        })),
        Math.round((SPEECH_MERGE_MS / 1000) * sampleRate),
      )
    : [{ from: 0, to: samples.length }]
  const mask = new Uint8Array(samples.length)
  for (const range of ranges) mask.fill(1, range.from, range.to)
  let peak = 0
  let energy = 0
  let count = 0
  for (const range of ranges) {
    for (let index = range.from; index < range.to; index++) {
      const value = samples[index] ?? 0
      const absolute = Math.abs(value)
      if (absolute > peak) peak = absolute
      energy += value * value
      count++
    }
  }
  const originalRms = count > 0 ? Math.sqrt(energy / count) : 0
  const gain = settings.autoGain
    ? peak > 1e-5
      ? Math.min(AUTO_GAIN_LIMIT, Math.max(1, AUTO_GAIN_TARGET / peak))
      : 1
    : settings.normalize && peak > 1e-5
      ? Math.min(2, 0.89 / peak)
      : 1

  let outputPeak = 0
  let outputEnergy = 0
  const keepNonSpeech = settings.maskNonSpeech === false || !settings.speechRanges?.length
  for (let index = 0; index < samples.length; index++) {
    const value = keepNonSpeech || mask[index] ? Math.max(-1, Math.min(1, (samples[index] ?? 0) * gain)) : 0
    samples[index] = value
    const absolute = Math.abs(value)
    if (absolute > outputPeak) outputPeak = absolute
    outputEnergy += value * value
  }
  const rms = Math.sqrt(outputEnergy / samples.length)
  return {
    samples,
    stats: stats(outputPeak, rms, clipped / samples.length, peak < 0.003 && originalRms < 0.0008, gain),
  }
}

export function parseWav(buffer: Uint8Array): WavData {
  if (buffer.byteLength < 44) throw new OcxError("wav-invalid", "audio file is too small to be a WAV", 2)
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  const riff = String.fromCharCode(...buffer.subarray(0, 4))
  const wave = String.fromCharCode(...buffer.subarray(8, 12))
  if (riff !== "RIFF" || wave !== "WAVE") throw new OcxError("wav-invalid", "not a RIFF/WAVE file", 2)
  let offset = 12
  let format = 0
  let channels = 0
  let sampleRate = 0
  let bitsPerSample = 0
  let dataOffset = 0
  let dataLength = 0
  while (offset + 8 <= buffer.byteLength) {
    const id = String.fromCharCode(...buffer.subarray(offset, offset + 4))
    const size = view.getUint32(offset + 4, true)
    const body = offset + 8
    if (id === "fmt ") {
      if (size < 16 || body + 16 > buffer.byteLength) throw new OcxError("wav-invalid", "invalid fmt chunk", 2)
      format = view.getUint16(body, true)
      channels = view.getUint16(body + 2, true)
      sampleRate = view.getUint32(body + 4, true)
      bitsPerSample = view.getUint16(body + 14, true)
      if (format === 0xfffe && size >= 40 && body + 26 <= buffer.byteLength) {
        format = view.getUint16(body + 24, true)
      }
    }
    if (id === "data") {
      dataOffset = body
      // Recorders killed before finalizing the RIFF header write 0 or
      // 0xFFFFFFFF. Fall back to the bytes that are actually present.
      dataLength = size === 0 || size === 0xffffffff ? buffer.byteLength - body : Math.min(size, buffer.byteLength - body)
      break
    }
    offset = body + size + (size % 2)
  }
  if (!dataOffset || !channels || !sampleRate) throw new OcxError("wav-invalid", "WAV is missing fmt or data chunks", 2)
  if (![1, 3].includes(format)) throw new OcxError("wav-unsupported", `unsupported WAV format ${format}; install ffmpeg for conversion`, 3)
  const bytesPerSample = bitsPerSample / 8
  if (![1, 2, 3, 4].includes(bytesPerSample) || (format === 3 && bitsPerSample !== 32)) {
    throw new OcxError("wav-unsupported", `unsupported sample format ${bitsPerSample}-bit`, 3)
  }
  const frames = Math.floor(dataLength / (bytesPerSample * channels))
  const samples = new Float32Array(frames)
  for (let frame = 0; frame < frames; frame++) {
    let sum = 0
    for (let channel = 0; channel < channels; channel++) {
      const position = dataOffset + (frame * channels + channel) * bytesPerSample
      sum += readSample(view, position, bitsPerSample, format)
    }
    samples[frame] = sum / channels
  }
  return { sampleRate, channels, bitsPerSample, format, samples }
}

function readSample(view: DataView, offset: number, bits: number, format: number) {
  if (format === 3) return clamp(view.getFloat32(offset, true))
  if (bits === 8) return (view.getUint8(offset) - 128) / 128
  if (bits === 16) return view.getInt16(offset, true) / 32768
  if (bits === 24) {
    const value = view.getUint8(offset) | (view.getUint8(offset + 1) << 8) | (view.getInt8(offset + 2) << 16)
    return value / 8388608
  }
  return view.getInt32(offset, true) / 2147483648
}

function clamp(value: number) {
  return Math.max(-1, Math.min(1, value))
}

export function resample(samples: Float32Array, from: number, to = WHISPER_RATE) {
  if (from === to) return samples
  const ratio = to / from
  const length = Math.max(1, Math.floor(samples.length * ratio))
  const output = new Float32Array(length)
  for (let index = 0; index < length; index++) {
    const position = index / ratio
    const left = Math.floor(position)
    const right = Math.min(samples.length - 1, left + 1)
    const fraction = position - left
    output[index] = (samples[left] ?? 0) * (1 - fraction) + (samples[right] ?? 0) * fraction
  }
  return output
}

export function encodeWav(samples: Float32Array, sampleRate = WHISPER_RATE) {
  const dataLength = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataLength)
  const view = new DataView(buffer)
  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) view.setUint8(offset + index, value.charCodeAt(index))
  }
  writeString(0, "RIFF")
  view.setUint32(4, 36 + dataLength, true)
  writeString(8, "WAVE")
  writeString(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeString(36, "data")
  view.setUint32(40, dataLength, true)
  let offset = 44
  for (const sample of samples) {
    view.setInt16(offset, Math.round(clamp(sample) * 32767), true)
    offset += 2
  }
  return new Uint8Array(buffer)
}

export async function toWhisperWav(input: string, output: string, normalize = false) {
  const buffer = fs.readFileSync(input)
  try {
    const wav = parseWav(buffer)
    const mono = resample(wav.samples, wav.sampleRate)
    const processed = preprocess(mono, { normalize, sampleRate: WHISPER_RATE })
    fs.writeFileSync(output, encodeWav(processed.samples, WHISPER_RATE))
    return {
      convertedWith: "builtin" as const,
      durationMs: Math.round((mono.length / WHISPER_RATE) * 1000),
      stats: processed.stats,
    }
  } catch (cause) {
    const ffmpeg = which("ffmpeg")
    if (!ffmpeg) {
      throw new OcxError(
        "audio-convert",
        `cannot convert ${input}: ${cause instanceof Error ? cause.message : String(cause)}. Install ffmpeg for non-PCM input.`,
        3,
      )
    }
    const result = await run(ffmpeg, ["-y", "-i", input, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", output], {
      timeoutMs: 120_000,
    })
    if (result.code !== 0) throw new OcxError("audio-convert", `ffmpeg failed: ${result.stderr.slice(0, 500)}`, 1)
    const converted = parseWav(fs.readFileSync(output))
    const processed = preprocess(converted.samples, { normalize, sampleRate: WHISPER_RATE })
    fs.writeFileSync(output, encodeWav(processed.samples, WHISPER_RATE))
    return {
      convertedWith: "ffmpeg" as const,
      durationMs: Math.round((processed.samples.length / WHISPER_RATE) * 1000),
      stats: processed.stats,
    }
  }
}

function mergeRanges(ranges: { from: number; to: number }[], gapSamples: number) {
  const sorted = [...ranges].sort((a, b) => a.from - b.from)
  const merged: { from: number; to: number }[] = []
  for (const range of sorted) {
    const last = merged[merged.length - 1]
    if (last && range.from <= last.to + gapSamples) {
      last.to = Math.max(last.to, range.to)
    } else {
      merged.push({ ...range })
    }
  }
  return merged
}

export function applyWavGain(file: string, options: PreprocessOptions) {
  const wav = parseWav(fs.readFileSync(file))
  const processed = preprocess(wav.samples, { ...options, sampleRate: wav.sampleRate })
  fs.writeFileSync(file, encodeWav(processed.samples, wav.sampleRate))
  return processed.stats
}

export function wavDuration(file: string) {
  const data = parseWav(fs.readFileSync(file))
  return Math.round((data.samples.length / data.sampleRate) * 1000)
}
