import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { run } from "../util/process.js"
import { downloadVerified } from "./download.js"

export type VadModel = {
  readonly id: string
  readonly file: string
  readonly url: string
  readonly sha256: string
  readonly size: number
  readonly license: string
  readonly note: string
}

// ggml-org/whisper-vad publishes this conversion of Silero VAD for whisper.cpp.
// The hash is pinned so a changed upstream file is rejected instead of used silently.
export const VAD_MODEL: VadModel = {
  id: "silero-v6.2.0",
  file: "ggml-silero-v6.2.0.bin",
  url: "https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v6.2.0.bin",
  sha256: "2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987",
  size: 885_098,
  license: "MIT (Silero VAD v6.2.0, ggml-org conversion)",
  note: "Small VAD model used by whisper.cpp to trim silence and split long recordings.",
}

export function vadModelPath(paths: OcxPaths) {
  return path.join(paths.models, VAD_MODEL.file)
}

export function resolveVadModel(paths: OcxPaths, configured?: string): string | undefined {
  const candidates = [configured, process.env.OCX_VAD_MODEL, vadModelPath(paths)]
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate
  }
  return undefined
}

export async function installVadModel(paths: OcxPaths, onProgress?: (received: number, total: number) => void) {
  const target = vadModelPath(paths)
  const download = await downloadVerified({
    url: VAD_MODEL.url,
    target,
    sha256: VAD_MODEL.sha256,
    size: VAD_MODEL.size,
    label: "voice-vad",
    onProgress,
  })
  return { path: target, downloaded: download.downloaded }
}

export function vadStatus(paths: OcxPaths, configured?: string) {
  const resolved = resolveVadModel(paths, configured)
  return {
    model: VAD_MODEL,
    path: resolved ?? null,
    installed: Boolean(resolved),
  }
}

export type SpeechSegment = {
  readonly fromMs: number
  readonly toMs: number
}

// whisper.cpp ships a speech-segment tool next to whisper-cli. It uses the same
// pinned Silero model, so speech presence is detected without loading Whisper.
export function resolveVadTool(paths: OcxPaths, enginePath?: string, configured?: string) {
  const names =
    process.platform === "win32"
      ? ["whisper-vad-speech-segments.exe", "vad-speech-segments.exe"]
      : ["whisper-vad-speech-segments", "vad-speech-segments"]
  const candidates = [configured, process.env.OCX_WHISPER_VAD_BIN]
  if (enginePath) {
    for (const name of names) candidates.push(path.join(path.dirname(enginePath), name))
  }
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate
  }
  if (!fs.existsSync(paths.models)) return undefined
  const stack = [paths.models]
  while (stack.length > 0) {
    const directory = stack.pop()
    if (!directory) break
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name)
      if (entry.isDirectory()) stack.push(absolute)
      else if (entry.isFile() && names.includes(entry.name)) return absolute
    }
  }
  return undefined
}

export function parseSpeechSegments(output: string) {
  const detected = /Detected (\d+) speech segments/.exec(output)
  if (!detected) return undefined
  const segments: SpeechSegment[] = []
  for (const match of output.matchAll(/Speech segment \d+: start = ([\d.]+), end = ([\d.]+)/g)) {
    const fromMs = Math.round(Number(match[1]) * 10)
    const toMs = Math.round(Number(match[2]) * 10)
    if (Number.isFinite(fromMs) && Number.isFinite(toMs) && toMs > fromMs) segments.push({ fromMs, toMs })
  }
  return { speech: Number(detected[1]) > 0 && segments.length > 0, segments }
}

export async function detectSpeech(options: {
  tool: string
  model: string
  audio: string
  timeoutMs?: number
}) {
  const result = await run(options.tool, ["-vm", options.model, "-f", options.audio, "-np"], {
    timeoutMs: options.timeoutMs ?? 60_000,
    maxOutputBytes: 2 * 1024 * 1024,
  })
  if (result.timedOut || result.code !== 0) return undefined
  return parseSpeechSegments(`${result.stdout}\n${result.stderr}`)
}
