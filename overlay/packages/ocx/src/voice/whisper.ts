import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { chmodPrivate, ensurePrivateTempDir } from "../util/fs.js"
import { run, which } from "../util/process.js"
import { installedModels, modelPath, VOICE_MODELS } from "./models.js"
import { polishTranscript } from "./arabic.js"
import { combinedConfidence, isLowConfidence, tokenConfidence } from "./confidence.js"
import { isKnownHallucination } from "./hallucination.js"
import { normalizeDeveloperTerms } from "./developer.js"
import { normalizeMixedLanguage } from "./mixed.js"
import { detectSpeech, resolveVadTool } from "./vad.js"
import { applyWavGain, toWhisperWav, type AudioStats } from "./wav.js"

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
  if (preferred) {
    const known = VOICE_MODELS.find((model) => model.id === preferred)
    if (known && fs.existsSync(modelPath(paths, known))) {
      return { path: modelPath(paths, known), id: known.id, source: "OCX models directory" }
    }
    return undefined
  }
  const candidates = [
    { path: configured, source: "config voice.modelPath" },
    { path: process.env.OCX_WHISPER_MODEL, source: "OCX_WHISPER_MODEL" },
  ]
  for (const candidate of candidates) {
    if (candidate.path && fs.existsSync(candidate.path)) {
      return { path: candidate.path, id: path.basename(candidate.path), source: candidate.source ?? "unknown" }
    }
  }
  const installed = installedModels(paths).filter((model) => model.installed)
  const selected = installed.find((model) => model.id === "base") ?? installed[0]
  if (selected) return { path: selected.path, id: selected.id, source: "OCX models directory" }
  return undefined
}

export type TranscriptionSegment = {
  readonly fromMs: number
  readonly toMs: number
  readonly text: string
  readonly confidence?: number
}

export type Transcription = {
  text: string
  raw: string
  engine: string
  model: string
  language: string
  durationMs: number
  audioMs: number
  stats?: AudioStats
  segments?: readonly TranscriptionSegment[]
  confidence?: number
  warning?: string
}

export async function transcribe(options: {
  paths: OcxPaths
  audio: string
  engine: Engine
  model: WhisperModel
  language: string
  timeoutMs?: number
  threads?: number
  vad?: string
  vadModel?: string
  vadTool?: string
  vadMinMs?: number
  prompt?: string
  normalize?: boolean
  autoGain?: boolean
  developerVocabulary?: boolean
  mixedLanguage?: boolean
  decode?: "fast" | "balanced" | "accurate"
  transliterations?: Record<string, string>
  suppressNonSpeech?: boolean
  onStage?: (stage: "preparing" | "detecting-speech" | "transcribing" | "cleaning") => void
}) {
  ensurePrivateTempDir(options.paths.tmp)
  const base = path.join(options.paths.tmp, `whisper-${process.pid}-${crypto.randomBytes(8).toString("hex")}`)
  const wav = `${base}.wav`
  const outputBase = `${base}.out`
  try {
    options.onStage?.("preparing")
    const converted = await toWhisperWav(options.audio, wav, false)
  chmodPrivate(wav)
  const vadTool = options.vadModel ? resolveVadTool(options.paths, options.engine.path, options.vadTool) : undefined
  if (vadTool && options.vadModel) options.onStage?.("detecting-speech")
  const speech =
    vadTool && options.vadModel ? await detectSpeech({ tool: vadTool, model: options.vadModel, audio: wav }) : undefined
  if (speech && !speech.speech) {
    return {
      text: "",
      raw: "",
      engine: options.engine.path,
      model: options.model.id,
      language: options.language,
      durationMs: 0,
      audioMs: converted.durationMs,
      stats: { ...converted.stats, silent: true, gain: 0 },
    } satisfies Transcription
  }
  if (!speech && converted.stats.silent) {
    return {
      text: "",
      raw: "",
      engine: options.engine.path,
      model: options.model.id,
      language: options.language,
      durationMs: 0,
      audioMs: converted.durationMs,
      stats: converted.stats,
    } satisfies Transcription
  }
  const stats =
    speech && options.autoGain !== false
      ? applyWavGain(wav, { autoGain: true, speechRanges: speech.segments })
      : options.normalize
        ? applyWavGain(wav, { normalize: true })
        : converted.stats
  const finalStats = speech?.speech ? { ...stats, silent: false } : stats
  const args = [
    "-m",
    options.model.path,
    "-f",
    wav,
    "-l",
    options.language === "auto" ? "auto" : options.language,
    "-ojf",
    "-of",
    outputBase,
    "-np",
  ]
  if (options.suppressNonSpeech !== false) args.push("-sns")
  if (options.threads && options.threads > 0) args.push("-t", String(options.threads))
  if (options.prompt) args.push("--prompt", options.prompt)
  if (options.decode === "fast") args.push("-bo", "1", "-bs", "1", "-nf")
  if (options.decode === "accurate") args.push("-bo", "8", "-bs", "8")
  if (options.vad && converted.durationMs >= (options.vadMinMs ?? 0)) {
    args.push("--vad", "-vm", options.vad, "-vspd", "200", "-vsd", "300", "-vp", "200", "-vo", "0.2")
  }
  options.onStage?.("transcribing")
  const result = await run(options.engine.path, args, {
      timeoutMs: options.timeoutMs ?? 15 * 60_000,
      maxOutputBytes: 4 * 1024 * 1024,
    })
    if (result.timedOut) throw new OcxError("voice-timeout", "local transcription timed out", 1)
    if (result.code !== 0) {
      throw new OcxError("voice-transcribe", `whisper engine exited with code ${result.code}: ${result.stderr.slice(0, 1_000)}`, 1)
    }
    const jsonFile = `${outputBase}.json`
    chmodPrivate(jsonFile)
    options.onStage?.("cleaning")
    const parsed = readWhisperJson(jsonFile)
    const detectedLanguage = parsed?.result?.language
    const effectiveLanguage = detectedLanguage && detectedLanguage !== "auto" ? detectedLanguage : options.language
    const allSegments =
      parsed?.transcription?.map((segment) => ({
        fromMs: segment.offsets?.from ?? 0,
        toMs: segment.offsets?.to ?? 0,
        text: segment.text?.trim() ?? "",
        confidence: tokenConfidence(segment.tokens),
      })) ?? []
    const segments = allSegments.filter((segment) => !isKnownHallucination(segment.text) && !isLowConfidence(segment))
    const droppedLowConfidence = allSegments.some((segment) => isLowConfidence(segment))
    const confidence = combinedConfidence(segments)
    const raw = (
      allSegments.map((segment) => segment.text).filter(Boolean).join(" ") ||
      (parsed ? "" : cleanStdout(result.stdout))
    ).trim()
    const cleaned = cleanTranscript(segments.map((segment) => segment.text).filter(Boolean).join(" "))
    const normalized = options.developerVocabulary === false ? cleaned : normalizeDeveloperTerms(cleaned)
    const mixed = options.mixedLanguage === false ? normalized : normalizeMixedLanguage(normalized, options.transliterations)
    const text = polishTranscript(mixed, effectiveLanguage)
    const speechMs = speech?.speech
      ? Math.min(
          converted.durationMs,
          speech.segments.reduce(
            (total, segment) =>
              total + Math.max(0, Math.min(segment.toMs, converted.durationMs) - Math.max(0, segment.fromMs)),
            0,
          ) + speech.segments.length * 240,
        )
      : converted.durationMs
    const boilerplate =
      (allSegments.length > 0 && segments.length === 0 && allSegments.some((segment) => isKnownHallucination(segment.text))) ||
      (!parsed && isKnownHallucination(text))
    const onlyLowConfidence = allSegments.length > 0 && segments.length === 0 && droppedLowConfidence
    const warning = boilerplate
      ? "Transcript discarded: known speech-to-text boilerplate was detected, which usually means the microphone captured noise instead of speech."
      : onlyLowConfidence
        ? "Transcript discarded: the decoder returned only low-confidence text. Check the microphone and background noise."
        : transcriptWarning(text, speechMs)
    return {
      text: warning ? "" : text,
      raw,
      engine: options.engine.path,
      model: options.model.id,
      language: effectiveLanguage,
      durationMs: result.durationMs,
      audioMs: converted.durationMs,
      stats: finalStats,
      segments,
      confidence,
      warning,
    } satisfies Transcription
  } finally {
    for (const file of [wav, `${outputBase}.json`]) fs.rmSync(file, { force: true })
  }
}

export function transcriptionTimeout(recordingSeconds: number) {
  return Math.min(15 * 60_000, Math.max(120_000, recordingSeconds * 2_000 + 60_000))
}

export function transcriptWarning(text: string, speechMs: number) {
  if (isKnownHallucination(text)) {
    return "Transcript discarded: known speech-to-text boilerplate was detected, which usually means the microphone captured noise instead of speech."
  }
  const words = countWords(text)
  if (words < 12) return undefined
  if (repeatedPhrase(text)) {
    return "Transcript discarded: repeated text was detected, which usually means the microphone captured noise instead of speech."
  }
  if (words / Math.max(0.25, speechMs / 1000) > 9) {
    return `Transcript discarded: ${words} words for ${(speechMs / 1000).toFixed(1)} s of detected speech is not plausible. Check the input device and microphone level.`
  }
  return undefined
}

function countWords(text: string) {
  return text.match(/[\p{L}\p{M}\p{N}]+/gu)?.length ?? 0
}

function repeatedPhrase(text: string) {
  const tokens = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  if (tokens.length < 12) return false
  const counts = new Map<string, number>()
  for (let index = 0; index + 4 <= tokens.length; index++) {
    const key = tokens.slice(index, index + 4).join(" ")
    const count = (counts.get(key) ?? 0) + 1
    if (count >= 3) return true
    counts.set(key, count)
  }
  return false
}

export function cleanTranscript(raw: string) {
  return raw
    .replace(/\[(?:BLANK_?AUDIO|MUSIC|APPLAUSE|LAUGHTER|PAUSE|NOISE|SILENCE|INAUDIBLE)\]/gi, "")
    .replace(
      /\((?:audience|applause|applauding|laughter|laughs|music|noise|silence|inaudible|birds|chirping|wind|rain|static)[^)]*\)/gi,
      "",
    )
    .replace(/\s+/g, " ")
    .trim()
}

function readWhisperJson(file: string) {
  if (!fs.existsSync(file)) return undefined
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as {
      result?: { language?: string }
      transcription?: {
        offsets?: { from?: number; to?: number }
        text?: string
        tokens?: { text?: string; p?: number }[]
      }[]
    }
  } catch {
    return undefined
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
