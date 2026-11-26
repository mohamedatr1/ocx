import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { loadConfig, updateConfig } from "@opencode/ocx/config"
import { resolvePaths } from "@opencode/ocx/paths"
import { listDevices, record, audioTempFile } from "@opencode/ocx/voice/capture"
import { suggestCorrections } from "@opencode/ocx/voice/codeaware"
import { installWhisperEngine } from "@opencode/ocx/voice/engine"
import { downloadModel, installedModels, removeModel } from "@opencode/ocx/voice/models"
import { speak } from "@opencode/ocx/voice/tts"
import { languageCode } from "@opencode/ocx/voice/language"
import {
  characterErrorRate,
  identifierAccuracy,
  summarize,
  wordErrorRate,
  type BenchmarkSample,
  type BenchmarkSampleResult,
} from "@opencode/ocx/voice/benchmark"
import { hardwareProfile, profileById, VOICE_PROFILES } from "@opencode/ocx/voice/profiles"
import { installVadModel, resolveVadModel, vadStatus } from "@opencode/ocx/voice/vad"
import { projectVocabulary, promptForLanguage } from "@opencode/ocx/voice/vocabulary"
import { resolveEngine, resolveModel, transcribe, transcriptionTimeout, voiceStatus } from "@opencode/ocx/voice/whisper"
import { OcxError } from "@opencode/ocx/util/errors"
import { parseJsonc } from "@opencode/ocx/util/json"
import { color, confirm, errorLine, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { topLevel } from "@opencode/ocx/util/git"
import { openIndex } from "@opencode/ocx/index/store"
import { resolveProject } from "@opencode/ocx/index/query"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

function selectedLanguage(requested: string, configured: string) {
  const value = requested === "auto" ? configured : requested
  const code = languageCode(value)
  if (!code) throw new OcxError("voice-language", `unsupported language "${requested}"; use a Whisper code such as en, fr, ar, es or de`, 2)
  return code
}

export const setup = ocxHandler(Ocx.voice.commands.setup, async (input) => {
  const paths = resolvePaths()
  const enginePath = optional(input.engine)
  if (enginePath && !fs.existsSync(enginePath)) {
    throw new OcxError("voice-engine", `engine path does not exist: ${enginePath}`, 2)
  }
  const requestedProfile = optional(input.profile)
  const selectedProfile = requestedProfile ? profileById(requestedProfile) : undefined
  const modelId = selectedProfile?.model ?? input.model
  let lastPercent = -1
  const download = await downloadModel(paths, modelId, (received, total) => {
    const percent = Math.floor((received / total) * 100)
    if (percent >= lastPercent + 10 || percent === 100) {
      lastPercent = percent
      errorLine(`downloading ${modelId}: ${percent}% (${Math.round(received / 1024 / 1024)} MiB)`)
    }
  })
  let vad: { readonly path: string; readonly downloaded: boolean } | undefined
  let vadNote: string | undefined
  lastPercent = -1
  try {
    vad = await installVadModel(paths, (received, total) => {
      const percent = Math.floor((received / total) * 100)
      if (percent >= lastPercent + 20 || percent === 100) {
        lastPercent = percent
        errorLine(`downloading VAD: ${percent}% (${Math.round(received / 1024)} KiB)`)
      }
    })
  } catch (cause) {
    vadNote = cause instanceof Error ? cause.message : String(cause)
  }
  const existingEngine = resolveEngine(paths, enginePath)
  let engine = existingEngine
  let engineDownloaded = false
  let engineNote: string | undefined
  if (!engine) {
    lastPercent = -1
    const installed = await installWhisperEngine(paths, (received, total) => {
      const percent = Math.floor((received / total) * 100)
      if (percent >= lastPercent + 20 || percent === 100) {
        lastPercent = percent
        errorLine(`downloading whisper.cpp: ${percent}% (${Math.round(received / 1024 / 1024)} MiB)`)
      }
    })
    if (installed.path) {
      engine = { path: installed.path, source: `whisper.cpp ${installed.version}` }
      engineDownloaded = installed.downloaded
    } else {
      engineNote = installed.note
    }
  }
  await updateConfig(paths, (config) => ({
    ...config,
    voice: {
      ...config.voice,
      ...(engine ? { enginePath: engine.path } : {}),
      ...(selectedProfile ? { profile: selectedProfile.id } : {}),
      modelPath: download.path,
      ...(vad ? { vad: true, vadModelPath: vad.path } : {}),
    },
  }))
  const result = {
    model: download.model.id,
    path: download.path,
    downloaded: download.downloaded,
    profile: selectedProfile?.id ?? null,
    vad: vad ? { path: vad.path, downloaded: vad.downloaded } : null,
    engine: engine ?? null,
    engineDownloaded,
    note: engineNote,
    vadNote,
  }
  if (input.json) return printJson(result)
  heading("Voice setup")
  field("Model", download.model.id)
  field("Model path", download.path)
  field("Downloaded", String(download.downloaded))
  if (selectedProfile) field("Profile", selectedProfile.id)
  field("VAD", vad ? `${vad.path} (${vad.downloaded ? "downloaded" : "verified"})` : "not installed")
  field("Engine", engine ? engine.path : "not found — install whisper.cpp and set voice.enginePath")
  if (engineNote) line(color.yellow(engineNote))
  if (vadNote) line(color.yellow(`VAD model was not installed: ${vadNote}`))
  if (!engine) line('Install whisper.cpp, then run: ocx config set voice.enginePath "C:\\\\path\\\\to\\\\whisper-cli.exe"')
})

export const status = ocxHandler(Ocx.voice.commands.status, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const report = voiceStatus(paths, config.voice.enginePath, config.voice.modelPath)
  const vad = vadStatus(paths, config.voice.vadModelPath)
  const hardware = hardwareProfile()
  const result = {
    ...report,
    profile: config.voice.profile,
    recommendedProfile: hardware.recommended,
    hardware,
    vad,
    developerVocabulary: config.voice.developerVocabulary,
    polish: config.voice.polish,
    polishModel: config.voice.polishModel ?? null,
  }
  if (input.json) return printJson(result)
  heading("Voice status")
  field("Engine", report.engine ? `${report.engine.path} (${report.engine.source})` : "not found")
  field("Model", report.model ? `${report.model.id} (${report.model.path})` : "not installed")
  field("Profile", `${config.voice.profile} (recommended: ${hardware.recommended})`)
  field("VAD", vad.path ? `${vad.path} (auto at ${config.voice.vadMinSeconds}s+)` : "not installed")
  field("Recorder", report.recorder.ffmpeg ?? report.recorder.arecord ?? report.recorder.parecord ?? "not found")
  field("Developer vocabulary", String(config.voice.developerVocabulary))
  field("AI polish", config.voice.polish)
  if (config.voice.polishModel) field("Polish model", `${config.voice.polishModel.providerID}/${config.voice.polishModel.id}`)
  field("Hardware", `${hardware.cpus} CPU, ${hardware.totalMemoryGiB} GiB RAM, ${hardware.platform}-${hardware.arch}`)
  field("Ready", String(report.ready))
  for (const note of report.notes) line(`  ${note}`)
})

export const configHandler = ocxHandler(Ocx.voice.commands.config, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const hardware = hardwareProfile()
  const vad = vadStatus(paths, config.voice.vadModelPath)
  const result = {
    voice: config.voice,
    hardware,
    recommendedProfile: hardware.recommended,
    vad,
  }
  if (input.json) return printJson(result)
  heading("Voice configuration")
  field("Language", config.voice.language)
  field("Profile", `${config.voice.profile} (recommended: ${hardware.recommended})`)
  field("Model", config.voice.modelPath ?? "not configured")
  field(
    "VAD",
    config.voice.vad
      ? `${vad.path ?? "model not installed"} (auto at ${config.voice.vadMinSeconds}s+)`
      : "disabled",
  )
  field("Speech auto gain", String(config.voice.autoGain))
  field("Legacy normalize gain", String(config.voice.normalize))
  field("Developer vocabulary", String(config.voice.developerVocabulary))
  field("Mixed-language terms", String(config.voice.mixedLanguage))
  field("Decode mode", config.voice.decode)
  field("AI polish", config.voice.polish)
  field(
    "Polish model",
    config.voice.polishModel ? `${config.voice.polishModel.providerID}/${config.voice.polishModel.id}` : "active TUI model",
  )
  field("Custom transliterations", String(Object.keys(config.voice.transliterations).length))
  field("Custom terms", config.voice.vocabulary.length ? config.voice.vocabulary.join(", ") : "none")
  field("Max recording", `${config.voice.maxSeconds}s`)
  field("Keep audio", String(config.voice.keepAudio))
  field("Hardware", `${hardware.cpus} CPU, ${hardware.totalMemoryGiB} GiB RAM, ${hardware.platform}-${hardware.arch}`)
})

export const profiles = ocxHandler(Ocx.voice.commands.profiles, async (input) => {
  const paths = resolvePaths()
  const installed = new Set(installedModels(paths).filter((model) => model.installed).map((model) => model.id))
  const hardware = hardwareProfile()
  const result = VOICE_PROFILES.map((profile) => ({
    ...profile,
    recommended: profile.id === hardware.recommended,
    installed: profile.model ? installed.has(profile.model) : false,
  }))
  if (input.json) return printJson({ hardware, profiles: result })
  heading("Voice profiles")
  field("Hardware", `${hardware.cpus} CPU, ${hardware.totalMemoryGiB} GiB RAM, ${hardware.platform}-${hardware.arch}`)
  field("Recommended", hardware.recommended)
  for (const profile of result) {
    line(
      `${profile.id.padEnd(14)} ${profile.model ?? "custom"}  ${profile.modelSize.padEnd(9)} ${profile.memory}` +
        `${profile.recommended ? "  recommended" : ""}${profile.installed ? "  installed" : ""}`,
    )
    line(`               ${profile.note}`)
  }
})

export const vad = ocxHandler(Ocx.voice.commands.vad, async (input) => {
  const paths = resolvePaths()
  let lastPercent = -1
  const installed = await installVadModel(paths, (received, total) => {
    const percent = Math.floor((received / total) * 100)
    if (percent >= lastPercent + 20 || percent === 100) {
      lastPercent = percent
      errorLine(`downloading VAD: ${percent}% (${Math.round(received / 1024)} KiB)`)
    }
  })
  if (input.json) return printJson(installed)
  line(`${installed.downloaded ? "Downloaded" : "Verified"} VAD model at ${installed.path}`)
})

export const devices = ocxHandler(Ocx.voice.commands.devices, async (input) => {
  const devices = await listDevices()
  if (input.json) return printJson(devices)
  heading("Audio input devices")
  if (devices.length === 0) return line("No audio devices were reported. Install ffmpeg (Windows/macOS) or alsa-utils (Linux).")
  for (const device of devices) line(`${device.id}  ${device.name}  (${device.platform})`)
})

export const models = ocxHandler(Ocx.voice.commands.models, async (input) => {
  const paths = resolvePaths()
  const list = installedModels(paths)
  if (input.json) return printJson(list)
  heading("Local speech models")
  for (const model of list) {
    line(`${model.id.padEnd(6)} ${model.installed ? "installed" : "not installed"}  ${model.size} bytes  ${model.license}`)
    line(`       ${model.url}`)
    if (model.installed) line(`       ${model.path}`)
  }
})

export const removeModelHandler = ocxHandler(Ocx.voice.commands["remove-model"], async (input) => {
  const paths = resolvePaths()
  if (!input.yes && !(await confirm(`Delete local model ${input.id}?`, false))) return
  const removed = removeModel(paths, input.id)
  const config = (await loadConfig(paths)).config
  if (config.voice.modelPath && !fs.existsSync(config.voice.modelPath)) {
    await updateConfig(paths, (current) => ({ ...current, voice: { ...current.voice, modelPath: undefined } }))
  }
  if (input.json) return printJson({ removed, id: input.id })
  line(removed ? `Removed ${input.id}.` : `${input.id} was not installed.`)
})

export const dictate = ocxHandler(Ocx.voice.commands.dictate, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const engine = resolveEngine(paths, config.voice.enginePath)
  if (!engine) throw new OcxError("voice-engine", 'no local whisper.cpp engine found; run "ocx voice setup" or install whisper-cli', 3)
  const model = resolveModel(paths, config.voice.modelPath, optional(input.model))
  if (!model) throw new OcxError("voice-model", 'no local speech model installed; run "ocx voice setup --model base"', 3)
  const audio = audioTempFile(paths.tmp)
  const recording = await record({ output: audio, seconds: input.seconds, device: optional(input.device) })
  const keepAudio = input.keepAudio || config.voice.keepAudio
  const language = selectedLanguage(input.language, config.voice.language)
  const prompt = promptForLanguage(language, await projectVocabulary(paths), config.voice.vocabulary)
  try {
    const transcription = await transcribe({
      paths,
      audio,
      engine,
      model,
      language,
      timeoutMs: transcriptionTimeout(config.voice.maxSeconds),
      threads: Math.min(8, Math.max(1, Math.floor(os.availableParallelism() / 2))),
      vad: config.voice.vad ? resolveVadModel(paths, config.voice.vadModelPath) : undefined,
      vadMinMs: config.voice.vadMinSeconds * 1000,
      prompt,
      normalize: config.voice.normalize,
      autoGain: config.voice.autoGain,
      mixedLanguage: config.voice.mixedLanguage,
      vadModel: resolveVadModel(paths, config.voice.vadModelPath),
      transliterations: config.voice.transliterations,
      decode: config.voice.decode,
      developerVocabulary: config.voice.developerVocabulary,
    })
    const suggestions = await codeSuggestions(transcription.raw)
    const final = transcription.text
    const kept = keepAudio ? retain(paths, audio) : null
    if (input.json) {
      printJson({ ...transcription, suggestions, keptAudio: kept, recording: { seconds: recording.seconds, recorder: recording.recorder } })
    } else {
      heading("Transcript preview")
      line(final || "(no speech detected)")
      if (suggestions.length > 0) {
        line("")
        line("Suggested code-aware corrections (not applied automatically):")
        for (const suggestion of suggestions) line(`  ${suggestion.from} -> ${suggestion.to} (${suggestion.confidence}, distance ${suggestion.distance})`)
      }
      line("")
      line("Nothing was submitted. Copy this text into your prompt if it is correct.")
      if (kept) line(`Audio retained at ${kept}`)
    }
  } finally {
    fs.rmSync(audio, { force: true })
  }
})

export const transcribeHandler = ocxHandler(Ocx.voice.commands.transcribe, async (input) => {
  const fileInput = optional(input.file)
  if (!fileInput) throw new OcxError("voice-file", "provide --file with an audio file", 2)
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const engine = resolveEngine(paths, config.voice.enginePath)
  if (!engine) throw new OcxError("voice-engine", "no local whisper.cpp engine found", 3)
  const model = resolveModel(paths, config.voice.modelPath, optional(input.model))
  if (!model) throw new OcxError("voice-model", "no local speech model installed", 3)
  const file = path.resolve(fileInput)
  if (!fs.existsSync(file)) throw new OcxError("voice-file", `audio file not found: ${file}`, 2)
  const language = selectedLanguage(input.language, config.voice.language)
  const prompt = promptForLanguage(language, await projectVocabulary(paths), config.voice.vocabulary)
  const transcription = await transcribe({
    paths,
    audio: file,
    engine,
    model,
    language,
    timeoutMs: transcriptionTimeout(config.voice.maxSeconds),
    vad: config.voice.vad ? resolveVadModel(paths, config.voice.vadModelPath) : undefined,
    vadMinMs: config.voice.vadMinSeconds * 1000,
    prompt,
    normalize: config.voice.normalize,
    autoGain: config.voice.autoGain,
    mixedLanguage: config.voice.mixedLanguage,
    vadModel: resolveVadModel(paths, config.voice.vadModelPath),
    transliterations: config.voice.transliterations,
    decode: config.voice.decode,
    developerVocabulary: config.voice.developerVocabulary,
  })
  const suggestions = transcription.warning ? [] : await codeSuggestions(transcription.raw)
  if (input.json) return printJson({ ...transcription, suggestions })
  heading("Transcript")
  line(transcription.text || (transcription.warning ? "(transcript discarded)" : "(no speech detected)"))
  if (transcription.warning) errorLine(transcription.warning)
  if (suggestions.length > 0) {
    line("")
    line("Suggested code-aware corrections (not applied automatically):")
    for (const suggestion of suggestions) line(`  ${suggestion.from} -> ${suggestion.to} (${suggestion.confidence})`)
  }
})

export const diagnose = ocxHandler(Ocx.voice.commands.diagnose, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const engine = resolveEngine(paths, config.voice.enginePath)
  if (!engine) throw new OcxError("voice-engine", "no local whisper.cpp engine found", 3)
  const model = resolveModel(paths, config.voice.modelPath, optional(input.model))
  if (!model) throw new OcxError("voice-model", "no local speech model installed", 3)
  const audio = audioTempFile(paths.tmp)
  try {
    const recording = await record({
      output: audio,
      seconds: Math.max(1, Math.min(30, input.seconds)),
      device: optional(input.device),
    })
    const language = selectedLanguage(input.language, config.voice.language)
    const prompt = promptForLanguage(language, await projectVocabulary(paths), config.voice.vocabulary)
    const transcription = await transcribe({
      paths,
      audio,
      engine,
      model,
      language,
      timeoutMs: transcriptionTimeout(config.voice.maxSeconds),
      threads: Math.min(8, Math.max(1, Math.floor(os.availableParallelism() / 2))),
      vad: config.voice.vad ? resolveVadModel(paths, config.voice.vadModelPath) : undefined,
      vadMinMs: config.voice.vadMinSeconds * 1000,
      prompt,
      normalize: config.voice.normalize,
      autoGain: config.voice.autoGain,
      mixedLanguage: config.voice.mixedLanguage,
      vadModel: resolveVadModel(paths, config.voice.vadModelPath),
      transliterations: config.voice.transliterations,
      decode: config.voice.decode,
      developerVocabulary: config.voice.developerVocabulary,
    })
    const stats = transcription.stats
    const warnings: string[] = []
    if (!stats) {
      warnings.push("No audio statistics were produced; try a different recorder.")
    } else {
      if (stats.silent) warnings.push("The recording is silent. Select another microphone or check the input level.")
      if (stats.clipping > 0.01) warnings.push("The input is clipping. Lower the microphone gain.")
      if (!stats.silent && stats.gain >= 4) {
        warnings.push(
          `The input was very quiet; speech auto gain added ${Math.round(20 * Math.log10(stats.gain))} dB. Raise the microphone level for a cleaner signal.`,
        )
      }
    }
    const keptAudio = input.keepAudio ? retain(paths, audio) : null
    const result = { recording, transcription, warnings, keptAudio }
    if (input.json) return printJson(result)
    heading("Voice diagnosis")
    field("Microphone", recording.device ?? optional(input.device) ?? "system default")
    field("Language", transcription.language)
    field("Duration", `${transcription.audioMs}ms`)
    field("Peak", stats ? `${(stats.peak * 100).toFixed(1)}%` : "unknown")
    field("RMS", stats ? `${(stats.rms * 100).toFixed(1)}%` : "unknown")
    field("Clipping", stats ? `${(stats.clipping * 100).toFixed(2)}%` : "unknown")
    field("Auto gain", stats ? (stats.gain > 0 ? `${(20 * Math.log10(stats.gain)).toFixed(1)} dB` : "not applied") : "unknown")
    field("Silent", stats ? String(stats.silent) : "unknown")
    if (keptAudio) field("Audio retained", keptAudio)
    line("")
    line(transcription.text || "(no speech detected)")
    for (const warning of warnings) line(color.yellow(warning))
  } finally {
    fs.rmSync(audio, { force: true })
  }
})

export const benchmark = ocxHandler(Ocx.voice.commands.benchmark, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const manifest = path.resolve(input.manifest)
  if (!fs.existsSync(manifest)) throw new OcxError("voice-benchmark", `manifest not found: ${manifest}`, 2)
  const samples = readBenchmarkManifest(manifest)
  const limit = optional(input.limit)
  const selected = limit ? samples.slice(0, Math.max(1, limit)) : samples
  if (selected.length === 0) throw new OcxError("voice-benchmark", "manifest contains no samples", 2)
  const engine = resolveEngine(paths, config.voice.enginePath)
  if (!engine) throw new OcxError("voice-engine", "no local whisper.cpp engine found", 3)
  const model = resolveModel(paths, config.voice.modelPath, optional(input.model))
  if (!model) throw new OcxError("voice-model", "no local speech model installed", 3)
  const vad = config.voice.vad ? resolveVadModel(paths, config.voice.vadModelPath) : undefined
  const projectTerms = await projectVocabulary(paths)
  const rssBefore = process.memoryUsage().rss
  const results: BenchmarkSampleResult[] = []
  for (const sample of selected) {
    if (!input.json) errorLine(`benchmarking ${sample.id} (${sample.language})…`)
    const transcription = await transcribe({
      paths,
      audio: sample.audio,
      engine,
      model,
      language: sample.language,
      timeoutMs: transcriptionTimeout(config.voice.maxSeconds),
      threads: Math.min(8, Math.max(1, Math.floor(os.availableParallelism() / 2))),
      vad,
      vadMinMs: config.voice.vadMinSeconds * 1000,
      prompt: sample.prompt ?? promptForLanguage(sample.language, projectTerms, config.voice.vocabulary),
      normalize: config.voice.normalize,
      autoGain: config.voice.autoGain,
      mixedLanguage: config.voice.mixedLanguage,
      vadModel: resolveVadModel(paths, config.voice.vadModelPath),
      transliterations: config.voice.transliterations,
      decode: config.voice.decode,
      developerVocabulary: config.voice.developerVocabulary,
    })
    results.push({
      id: sample.id,
      language: sample.language,
      category: sample.category ?? "uncategorized",
      reference: sample.text,
      hypothesis: transcription.text,
      wer: wordErrorRate(sample.text, transcription.text),
      cer: characterErrorRate(sample.text, transcription.text),
      identifierAccuracy: identifierAccuracy(sample.text, transcription.text),
      latencyMs: transcription.durationMs,
      audioMs: transcription.audioMs,
    })
  }
  const summary = summarize(results)
  const report = {
    manifest,
    engine: engine.path,
    model: model.id,
    vad: vad ?? null,
    developerVocabulary: config.voice.developerVocabulary,
    rssBefore,
    rssAfter: process.memoryUsage().rss,
    summary,
  }
  const reportFile = optional(input.report)
  if (reportFile) {
    const target = path.resolve(reportFile)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, JSON.stringify(report, null, 2) + "\n")
  }
  if (input.json) return printJson(report)
  const percent = (value: number) => `${(value * 100).toFixed(1)}%`
  heading("Voice benchmark")
  field("Model", `${model.id} (${model.path})`)
  field("VAD", vad ?? "not installed")
  field("Samples", String(results.length))
  field("WER", percent(summary.overall.wer))
  field("CER", percent(summary.overall.cer))
  field("Identifier accuracy", percent(summary.overall.identifierAccuracy))
  field("Latency", `${summary.overall.latencyMs}ms for ${summary.overall.audioMs}ms audio (RTF ${summary.overall.realtimeFactor.toFixed(2)})`)
  for (const [language, aggregate] of Object.entries(summary.byLanguage)) {
    line(`${language}: WER ${percent(aggregate.wer)}, CER ${percent(aggregate.cer)}, identifiers ${percent(aggregate.identifierAccuracy)}`)
  }
  for (const result of results) {
    line(`${result.id}: WER ${percent(result.wer)}, CER ${percent(result.cer)}, identifiers ${percent(result.identifierAccuracy)}, ${result.latencyMs}ms`)
  }
  if (reportFile) line(`Report written to ${path.resolve(reportFile)}`)
  line("Reference transcripts are user-supplied; verify dataset licensing and privacy before sharing.")
})

export const speakHandler = ocxHandler(Ocx.voice.commands.speak, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const file = optional(input.file)
  const text = file ? fs.readFileSync(path.resolve(file), "utf8") : input.text.join(" ")
  if (!text.trim()) throw new OcxError("tts-text", "provide text or --file", 2)
  const result = await speak(text.slice(0, 20_000), {
    enginePath: config.voice.tts.enginePath,
    modelPath: config.voice.tts.modelPath,
    tmpDir: paths.tmp,
    play: !input.noPlay,
  })
  if (input.json) return printJson(result)
  line(`Speech written to ${result.file}${result.played ? " and played" : " (no audio player found; file kept)"}`)
})

export const clean = ocxHandler(Ocx.voice.commands.clean, async (input) => {
  const paths = resolvePaths()
  if (!input.yes && !(await confirm("Delete retained recordings and temporary voice files?", false))) return
  let removed = 0
  for (const directory of [paths.voice, paths.tmp]) {
    if (!fs.existsSync(directory)) continue
    for (const file of fs.readdirSync(directory)) {
      if (directory === paths.tmp && !/^(recording-|speech-|whisper-)/.test(file)) continue
      if (directory === paths.voice && !/\.wav$/i.test(file)) continue
      fs.rmSync(path.join(directory, file), { force: true })
      removed++
    }
  }
  if (input.json) return printJson({ removed })
  line(`Removed ${removed} file(s).`)
})

function retain(paths: ReturnType<typeof resolvePaths>, audio: string) {
  fs.mkdirSync(paths.voice, { recursive: true })
  const target = path.join(paths.voice, `recording-${new Date().toISOString().replace(/[:.]/g, "-")}.wav`)
  fs.copyFileSync(audio, target)
  return target
}

function readBenchmarkManifest(file: string): BenchmarkSample[] {
  const raw = parseJsonc<unknown>(fs.readFileSync(file, "utf8"), file)
  const entries = Array.isArray(raw)
    ? raw
    : typeof raw === "object" && raw !== null && Array.isArray((raw as { samples?: unknown }).samples)
      ? (raw as { samples: unknown[] }).samples
      : undefined
  if (!entries) throw new OcxError("voice-benchmark", "manifest must be an array or an object with a samples array", 2)
  const ids = new Set<string>()
  return entries.map((entry, index) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new OcxError("voice-benchmark", `sample ${index} is not an object`, 2)
    }
    const sample = entry as Record<string, unknown>
    const id = stringField(sample.id, `sample ${index} id`)
    if (ids.has(id)) throw new OcxError("voice-benchmark", `duplicate sample id: ${id}`, 2)
    ids.add(id)
    const text = stringField(sample.text, `sample ${id} text`)
    const language = languageCode(stringField(sample.language, `sample ${id} language`))
    if (!language) throw new OcxError("voice-benchmark", `sample ${id} language is not a Whisper code`, 2)
    const audio = path.resolve(path.dirname(file), stringField(sample.audio, `sample ${id} audio`))
    if (!fs.existsSync(audio)) throw new OcxError("voice-benchmark", `sample ${id} audio not found: ${audio}`, 2)
    const category = sample.category === undefined ? undefined : stringField(sample.category, `sample ${id} category`)
    const prompt = sample.prompt === undefined ? undefined : stringField(sample.prompt, `sample ${id} prompt`)
    return { id, audio, text, language, category, prompt }
  })
}

function stringField(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new OcxError("voice-benchmark", `${label} must be a non-empty string`, 2)
  return value
}

async function codeSuggestions(transcript: string) {
  const paths = resolvePaths()
  if (!fs.existsSync(paths.indexDb)) return []
  const opened = openIndex(paths)
  try {
    const root = (await topLevel(process.cwd())) ?? process.cwd()
    const project = resolveProject(opened.db, root)
    const rows = opened.db.query("SELECT DISTINCT name FROM symbols WHERE project_id = ? LIMIT 2000").all(project.id) as { name: string }[]
    return suggestCorrections(transcript, rows.map((row) => row.name))
  } catch {
    return []
  } finally {
    opened.db.close()
  }
}
