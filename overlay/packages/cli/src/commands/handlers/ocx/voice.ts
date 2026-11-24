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
import { resolveEngine, resolveModel, transcribe, voiceStatus } from "@opencode/ocx/voice/whisper"
import { OcxError } from "@opencode/ocx/util/errors"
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
  let lastPercent = -1
  const download = await downloadModel(paths, input.model, (received, total) => {
    const percent = Math.floor((received / total) * 100)
    if (percent >= lastPercent + 10 || percent === 100) {
      lastPercent = percent
      errorLine(`downloading ${input.model}: ${percent}% (${Math.round(received / 1024 / 1024)} MiB)`)
    }
  })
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
      modelPath: download.path,
    },
  }))
  const result = { model: download.model.id, path: download.path, downloaded: download.downloaded, engine: engine ?? null, engineDownloaded, note: engineNote }
  if (input.json) return printJson(result)
  heading("Voice setup")
  field("Model", download.model.id)
  field("Model path", download.path)
  field("Downloaded", String(download.downloaded))
  field("Engine", engine ? engine.path : "not found — install whisper.cpp and set voice.enginePath")
  if (engineNote) line(color.yellow(engineNote))
  if (!engine) line('Install whisper.cpp, then run: ocx config set voice.enginePath "C:\\\\path\\\\to\\\\whisper-cli.exe"')
})

export const status = ocxHandler(Ocx.voice.commands.status, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const report = voiceStatus(paths, config.voice.enginePath, config.voice.modelPath)
  if (input.json) return printJson(report)
  heading("Voice status")
  field("Engine", report.engine ? `${report.engine.path} (${report.engine.source})` : "not found")
  field("Model", report.model ? `${report.model.id} (${report.model.path})` : "not installed")
  field("Recorder", report.recorder.ffmpeg ?? report.recorder.arecord ?? report.recorder.parecord ?? "not found")
  field("Ready", String(report.ready))
  for (const note of report.notes) line(`  ${note}`)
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
  try {
    const transcription = await transcribe({
      paths,
      audio,
      engine,
      model,
      language: selectedLanguage(input.language, config.voice.language),
      timeoutMs: config.voice.maxSeconds * 60_000,
      threads: Math.min(8, Math.max(1, Math.floor(os.availableParallelism() / 2))),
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
  const transcription = await transcribe({
    paths,
    audio: file,
    engine,
    model,
    language: selectedLanguage(input.language, config.voice.language),
    timeoutMs: config.voice.maxSeconds * 60_000,
  })
  const suggestions = await codeSuggestions(transcription.raw)
  if (input.json) return printJson({ ...transcription, suggestions })
  heading("Transcript")
  line(transcription.text || "(no speech detected)")
  if (suggestions.length > 0) {
    line("")
    line("Suggested code-aware corrections (not applied automatically):")
    for (const suggestion of suggestions) line(`  ${suggestion.from} -> ${suggestion.to} (${suggestion.confidence})`)
  }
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
