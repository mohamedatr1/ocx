import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { chmodPrivate, ensurePrivateTempDir } from "../util/fs.js"
import { run, which } from "../util/process.js"
import { installedModels, modelPath, VOICE_MODELS } from "./models.js"
import { toWhisperWav } from "./wav.js"

export type Engine = { path: string; source: string }
export type WhisperModel = { path: string; id: string; source: string }

export function resolveEngine(paths: OcxPaths, configured?: string): Engine | undefined {
  const candidates = [
    { path: configured, source: "config voice.enginePath" },
    { path: process.env.OCX_WHISPER_BIN, source: "OCX_WHISPER_BIN" },
    { path: path.join(paths.models, process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli"), source: "OCX models directory" },
    { path: which("whisper-cli"), source: "PATH" },
    { path: which("whisper"), source: "PATH" },
  ]
  for (const candidate of candidates) {
    if (!candidate.path) continue
    if (fs.existsSync(candidate.path)) return { path: candidate.path, source: candidate.source ?? "unknown" }
  }
  const nested = findEngineInModels(paths)
  if (nested) return { path: nested, source: "OCX installed engine" }
  return undefined
}

function findEngineInModels(paths: OcxPaths) {
  if (!fs.existsSync(paths.models)) return undefined
  const name = process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli"
  const stack = [paths.models]
  while (stack.length > 0) {
    const directory = stack.pop()
    if (!directory) break
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name)
      if (entry.isDirectory()) stack.push(absolute)
      else if (entry.isFile() && entry.name === name) return absolute
    }
  }
  return undefined
}

export function resolveModel(paths: OcxPaths, configured?: string, preferred?: string): WhisperModel | undefined {
  const candidates = [
    { path: configured, source: "config voice.modelPath" },
    { path: process.env.OCX_WHISPER_MODEL, source: "OCX_WHISPER_MODEL" },
  ]
  for (const candidate of candidates) {
    if (candidate.path && fs.existsSync(candidate.path)) return { path: candidate.path, id: path.basename(candidate.path), source: candidate.source ?? "unknown" }
  }
  const installed = installedModels(paths).filter((model) => model.installed)
  const selected = preferred ? installed.find((model) => model.id === preferred) : installed.find((model) => model.id === "base") ?? installed[0]
  if (selected) return { path: selected.path, id: selected.id, source: "OCX models directory" }
  const known = VOICE_MODELS.find((model) => model.id === preferred)
  if (known && fs.existsSync(modelPath(paths, known))) return { path: modelPath(paths, known), id: known.id, source: "OCX models directory" }
  return undefined
}

export type Transcription = {
  text: string
  raw: string
  engine: string
  model: string
  language: string
  durationMs: number
  audioMs: number
}

export async function transcribe(options: {
  paths: OcxPaths
  audio: string
  engine: Engine
  model: WhisperModel
  language: string
  timeoutMs?: number
  threads?: number
}) {
  ensurePrivateTempDir(options.paths.tmp)
  const base = path.join(options.paths.tmp, `whisper-${process.pid}-${crypto.randomBytes(8).toString("hex")}`)
  const wav = `${base}.wav`
  const converted = await toWhisperWav(options.audio, wav)
  chmodPrivate(wav)
  const outputBase = `${base}.out`
  const args = [
    "-m",
    options.model.path,
    "-f",
    wav,
    "-l",
    options.language === "auto" ? "auto" : options.language,
    "-otxt",
    "-of",
    outputBase,
    "-np",
    "-nt",
  ]
  if (options.threads && options.threads > 0) args.push("-t", String(options.threads))
  const result = await run(options.engine.path, args, {
    timeoutMs: options.timeoutMs ?? 15 * 60_000,
    maxOutputBytes: 4 * 1024 * 1024,
  })
  try {
    if (result.timedOut) throw new OcxError("voice-timeout", "local transcription timed out", 1)
    if (result.code !== 0) {
      throw new OcxError("voice-transcribe", `whisper engine exited with code ${result.code}: ${result.stderr.slice(0, 1_000)}`, 1)
    }
    const textFile = `${outputBase}.txt`
    chmodPrivate(textFile)
    const raw = (fs.existsSync(textFile) ? fs.readFileSync(textFile, "utf8") : cleanStdout(result.stdout)).trim()
    const text = raw.replace(/\[BLANK_?AUDIO\]/gi, "").trim()
    return {
      text,
      raw,
      engine: options.engine.path,
      model: options.model.id,
      language: options.language,
      durationMs: result.durationMs,
      audioMs: converted.durationMs,
    } satisfies Transcription
  } finally {
    for (const file of [wav, `${outputBase}.txt`]) fs.rmSync(file, { force: true })
  }
}

function cleanStdout(value: string) {
  return value
    .split(/\r?\n/)
    .filter((line) => line.trim() && !/^\[[\d:.,\s>-]+\]/.test(line) && !/^whisper_|^system_info|^main:/.test(line))
    .join(" ")
    .trim()
}

export function voiceStatus(paths: OcxPaths, configuredEngine?: string, configuredModel?: string) {
  const engine = resolveEngine(paths, configuredEngine)
  const model = resolveModel(paths, configuredModel)
  const models = installedModels(paths)
  const recorder = {
    ffmpeg: which("ffmpeg") ?? undefined,
    arecord: which("arecord") ?? undefined,
    parecord: which("parecord") ?? undefined,
  }
  return {
    engine: engine ?? null,
    model: model ?? null,
    models,
    recorder,
    ready: Boolean(engine && model && (recorder.ffmpeg || recorder.arecord || recorder.parecord)),
    notes: [
      !engine ? "no local whisper.cpp engine found; install whisper.cpp and set voice.enginePath or OCX_WHISPER_BIN" : undefined,
      !model ? 'no voice model installed; run "ocx voice setup --model base"' : undefined,
      !recorder.ffmpeg && !recorder.arecord && !recorder.parecord ? "no supported audio recorder found; install ffmpeg (Windows/macOS) or alsa-utils (Linux)" : undefined,
    ].filter((note): note is string => Boolean(note)),
  }
}
