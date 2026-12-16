import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { loadConfig, updateConfig, type OcxConfig } from "@opencode/ocx/config"
import { resolvePaths } from "@opencode/ocx/paths"
import { checkUpdate } from "@opencode/ocx/update/service"
import { readAudit } from "@opencode/ocx/security/audit-log"
import { audioTempFile, listDevices, startRecording, type ActiveRecording } from "@opencode/ocx/voice/capture"
import { languageCode } from "@opencode/ocx/voice/language"
import { readAudioLevel } from "@opencode/ocx/voice/level"
import { installedModels } from "@opencode/ocx/voice/models"
import { resolveVadModel } from "@opencode/ocx/voice/vad"
import { buildPolishPrompt, technicalTokens, validatePolish } from "@opencode/ocx/voice/polish"
import { projectVocabulary, promptForLanguage } from "@opencode/ocx/voice/vocabulary"
import { resolveEngine, resolveModel, transcribe, transcriptionTimeout } from "@opencode/ocx/voice/whisper"
import { createMemo, createSignal, onCleanup, Show } from "solid-js"
import type { KeymapCommand } from "@opencode/plugin/tui/context"
import { Plugin } from "@opencode/plugin/tui"
import { spawnCompanion, createPairingOffer, listPending, approvePairing, rejectPairing, enableTunnel, waitForTunnel, liveRuntime, stopCompanion } from "../remote/service"
import { readConfig, serverIdentity } from "../remote/store"
import { resolveBind } from "../remote/service"
import { openPairingPage, writePairingPage } from "../remote/pairing-page"
import { completionPlugin } from "./complete/plugin"

type CommandResult = { code: number; stdout: string; stderr: string }
type Invocation = { command: string; prefix: string[] }

type VoiceStatus = {
  engine?: { path: string; source: string } | null
  model?: { id: string; path: string } | null
  recorder: { ffmpeg?: string; arecord?: string; parecord?: string }
  ready: boolean
  notes: string[]
}

type VoiceModel = { id: string; installed: boolean; size: number; license: string; path: string }
type ModelEntry = {
  providerID: string
  id: string
  name: string
  limit?: { context?: number }
  cost?: readonly { input?: number }[]
  capabilities?: { tools?: boolean }
}
type VoiceResult = {
  text: string
  raw?: string
  warning?: string
  language?: string
  model?: string
  suggestions?: { from: string; to: string; confidence: string; distance: number }[]
  keptAudio?: string | null
}

type ProcessingState = { stage: string; detail: string; started: number }
type PolishOutcome = { text: string; model?: string; warning?: string }
type FinishOutcome = "inserted" | "keep" | "discard"

const DEFAULT_TIMEOUT = 30 * 60_000
const POLISH_TIMEOUT = 15_000
const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]/g
const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]

function cliInvocation(): Invocation {
  if (!/(?:^|[\\/])bun(?:\.exe)?$/i.test(process.execPath)) return { command: process.execPath, prefix: [] }
  const entry = process.argv[1]
  if (!entry) throw new Error("cannot locate the OCX entrypoint in development mode")
  const normalized = path.resolve(entry)
  const marker = `${path.sep}packages${path.sep}cli${path.sep}`
  const root = normalized.includes(marker) ? normalized.slice(0, normalized.indexOf(marker)) : path.resolve(path.dirname(normalized), "..")
  return {
    command: process.execPath,
    prefix: ["--tsconfig-override", path.join(root, "packages", "cli", "tsconfig.json"), normalized],
  }
}

function clean(value: string) {
  return value.replace(ANSI, "").trim()
}

export function splitArgs(input: string) {
  const result: string[] = []
  let current = ""
  let quote: '"' | "'" | undefined
  for (let index = 0; index < input.length; index++) {
    const char = input[index]
    if (quote) {
      if (char === quote) quote = undefined
      else current += char
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (/\s/.test(char ?? "")) {
      if (current) result.push(current)
      current = ""
      continue
    }
    current += char
  }
  if (current) result.push(current)
  return result
}

async function runOcx(args: string[], options: { timeoutMs?: number; allowFailure?: boolean } = {}): Promise<CommandResult> {
  if (args.length === 0) throw new Error("no OCX command was provided")
  const invocation = cliInvocation()
  const development = invocation.prefix.length > 0
  const child = Bun.spawn({
    cmd: [invocation.command, ...invocation.prefix, ...args],
    cwd: process.cwd(),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...(development ? { OCX_DEV: "1" } : {}) },
  })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    child.kill()
  }, options.timeoutMs ?? DEFAULT_TIMEOUT)
  try {
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    const result = { code, stdout: clean(stdout), stderr: clean(stderr) }
    if (timedOut) throw new Error(`OCX command timed out after ${Math.round((options.timeoutMs ?? DEFAULT_TIMEOUT) / 60_000)} minutes`)
    if (result.code !== 0 && !options.allowFailure) {
      throw new Error(result.stderr || result.stdout || `OCX command exited with code ${result.code}`)
    }
    return result
  } finally {
    clearTimeout(timer)
  }
}

async function runJson<T>(args: string[], timeoutMs = DEFAULT_TIMEOUT): Promise<T> {
  const result = await runOcx([...args, "--json"], { timeoutMs })
  try {
    return JSON.parse(result.stdout) as T
  } catch {
    throw new Error(result.stdout || result.stderr || "OCX command did not return JSON")
  }
}

function output(value: string) {
  return value.length > 8_000 ? `${value.slice(0, 8_000)}\n\n… truncated; run the command in a terminal for the full output` : value
}

async function show(context: Plugin.Context, title: string, value: string) {
  await context.ui.dialog.alert({ title, message: output(value) })
}

type PromptEditor = {
  readonly plainText: string
  readonly isDestroyed: boolean
  insertText(text: string): void
  gotoBufferEnd(): void
}

function insertTranscript(editor: PromptEditor | null, transcript: string) {
  if (!editor || editor.isDestroyed) return false
  const existing = editor.plainText
  editor.insertText(`${existing && !/\s$/.test(existing) ? " " : ""}${transcript}`)
  editor.gotoBufferEnd()
  return true
}

type VoicePreferences = { language: string; device: string }

const WAVE_BARS = 16
const ACCESSIBLE_TUI = process.env.OCX_TUI_ACCESSIBLE === "1" || process.env.ACCESSIBLE === "1"
const WAVE_GLYPHS = ["·", "▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]

function waveGlyph(level: number) {
  return WAVE_GLYPHS[Math.min(WAVE_GLYPHS.length - 1, Math.max(0, Math.round(level * (WAVE_GLYPHS.length - 1))))]
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, "0")}s`
}

const VOICE_LANGUAGES = [
  ["auto", "Auto detect"],
  ["en", "English"],
  ["fr", "French"],
  ["ar", "Arabic"],
  ["es", "Spanish"],
  ["de", "German"],
  ["it", "Italian"],
  ["pt", "Portuguese"],
  ["nl", "Dutch"],
  ["ru", "Russian"],
  ["uk", "Ukrainian"],
  ["pl", "Polish"],
  ["tr", "Turkish"],
  ["fa", "Persian"],
  ["ur", "Urdu"],
  ["hi", "Hindi"],
  ["bn", "Bengali"],
  ["pa", "Punjabi"],
  ["gu", "Gujarati"],
  ["mr", "Marathi"],
  ["ta", "Tamil"],
  ["te", "Telugu"],
  ["kn", "Kannada"],
  ["ml", "Malayalam"],
  ["zh", "Chinese"],
  ["ja", "Japanese"],
  ["ko", "Korean"],
  ["vi", "Vietnamese"],
  ["th", "Thai"],
  ["id", "Indonesian"],
  ["ms", "Malay"],
  ["tl", "Tagalog"],
  ["sv", "Swedish"],
  ["da", "Danish"],
  ["no", "Norwegian"],
  ["fi", "Finnish"],
  ["cs", "Czech"],
  ["sk", "Slovak"],
  ["hu", "Hungarian"],
  ["ro", "Romanian"],
  ["bg", "Bulgarian"],
  ["el", "Greek"],
  ["he", "Hebrew"],
  ["sw", "Swahili"],
  ["af", "Afrikaans"],
  ["ca", "Catalan"],
  ["hr", "Croatian"],
  ["sr", "Serbian"],
  ["sl", "Slovenian"],
  ["et", "Estonian"],
  ["lv", "Latvian"],
  ["lt", "Lithuanian"],
  ["is", "Icelandic"],
  ["cy", "Welsh"],
  ["be", "Belarusian"],
  ["kk", "Kazakh"],
  ["uz", "Uzbek"],
  ["az", "Azerbaijani"],
  ["ka", "Georgian"],
  ["hy", "Armenian"],
  ["km", "Khmer"],
  ["lo", "Lao"],
  ["my", "Burmese"],
  ["ne", "Nepali"],
  ["si", "Sinhala"],
  ["am", "Amharic"],
  ["yo", "Yoruba"],
  ["zu", "Zulu"],
  ["custom", "Other language code…"],
] as const

type ActiveVoiceRecording = {
  readonly recording: ActiveRecording
  readonly language: string
  readonly editor: PromptEditor | null
}

function createVoice(context: Plugin.Context) {
  const paths = resolvePaths()
  const stored = context.storage.store<VoicePreferences>("voice", { initial: { language: "", device: "" } })
  const preferences = stored[0]
  const updatePreferences = stored[1]
  let active: ActiveVoiceRecording | undefined
  let last: { file: string; language: string; editor: PromptEditor | null } | undefined
  const [recording, setRecording] = createSignal(false)
  const [wave, setWave] = createSignal<number[]>(Array(WAVE_BARS).fill(0))
  const [elapsed, setElapsed] = createSignal(0)
  const [meterLabel, setMeterLabel] = createSignal("")
  const [processing, setProcessing] = createSignal<ProcessingState>()
  const [polish, setPolish] = createSignal<"off" | "ai">("off")
  let meter: ReturnType<typeof setInterval> | undefined
  let autoStop: ReturnType<typeof setTimeout> | undefined
  let meterStarted = 0
  let meterPeak = 0
  let processingVisible = false

  function clearAutoStop() {
    if (autoStop) clearTimeout(autoStop)
    autoStop = undefined
  }

  function startMeter(file: string, label: string) {
    stopMeter()
    meterStarted = Date.now()
    meterPeak = 0
    setMeterLabel(label)
    setRecording(true)
    setWave(Array(WAVE_BARS).fill(0))
    meter = setInterval(() => {
      meterPeak = Math.max(readAudioLevel(file), meterPeak * 0.72)
      setWave((current) => [...current.slice(1), meterPeak])
      setElapsed(Math.floor((Date.now() - meterStarted) / 1_000))
    }, 90)
  }

  function stopMeter() {
    if (meter) clearInterval(meter)
    meter = undefined
    setRecording(false)
    setElapsed(0)
    setWave(Array(WAVE_BARS).fill(0))
    setMeterLabel("")
  }

  function updateProcessing(stage: string, detail: string) {
    setProcessing((current) => (current ? { ...current, stage, detail } : { stage, detail, started: Date.now() }))
  }

  function showProcessing(stage: string, detail: string) {
    updateProcessing(stage, detail)
    if (processingVisible) return
    processingVisible = true
    context.ui.dialog.set({ size: "medium", centered: true })
    context.ui.dialog.show(
      () => <ProcessingView />,
      () => {
        processingVisible = false
      },
    )
  }

  function hideProcessing() {
    setProcessing(undefined)
    if (!processingVisible) return
    processingVisible = false
    context.ui.dialog.clear()
  }

  function ProcessingView() {
    const [tick, setTick] = createSignal(0)
    const timer = setInterval(() => setTick((value) => value + 1), 120)
    onCleanup(() => clearInterval(timer))
    const elapsed = createMemo(() => {
      tick()
      const current = processing()
      return current ? Math.max(0, (Date.now() - current.started) / 1_000) : 0
    })
    return (
      <box flexDirection="column" gap={1} padding={1}>
        <box flexDirection="row" gap={1}>
          <text fg={context.theme.text.feedback.info.base}>{SPINNER[tick() % SPINNER.length]}</text>
          <text fg={context.theme.text.base}>{processing()?.stage ?? "Working"}</text>
        </box>
        <Show when={processing()?.detail}>
          <text fg={context.theme.text.muted}>{processing()?.detail}</text>
        </Show>
        <text fg={context.theme.text.muted}>{elapsed().toFixed(1)}s elapsed</text>
        <text fg={context.theme.text.muted}>Transcription continues if this panel is closed.</text>
      </box>
    )
  }

  function Meter() {
    const theme = context.theme
    if (ACCESSIBLE_TUI) {
      return (
        <Show when={recording()}>
          <box flexDirection="row" gap={1} flexShrink={0}>
            <text fg={theme.text.feedback.error.base}>REC</text>
            <text fg={theme.text.base}>{clock(elapsed())}</text>
            <text fg={theme.text.muted}>{meterLabel()}</text>
            <text fg={theme.text.muted}>Use /voice stop or the Stop button</text>
          </box>
        </Show>
      )
    }
    return (
      <>
        <Show when={recording()}>
          <box flexDirection="row" gap={1} flexShrink={0}>
            <text fg={theme.text.feedback.error.base}>●</text>
            <text fg={theme.text.base}>REC</text>
            <box flexDirection="row">
              {wave().map((level) => (
                <text fg={level > 0.02 ? theme.text.base : theme.text.muted}>{waveGlyph(level)}</text>
              ))}
            </box>
            <text fg={theme.text.muted}>{clock(elapsed())}</text>
            <text fg={theme.text.muted}>
              {meterLabel().length > 12 ? `${meterLabel().slice(0, 11)}…` : meterLabel()}
            </text>
            <box
              flexShrink={0}
              paddingLeft={1}
              paddingRight={1}
              backgroundColor={theme.background.action.destructive.base}
              onMouseUp={(event) => {
                event.stopPropagation()
                void stop()
              }}
            >
              <text fg={theme.text.action.destructive.base}>■ Stop</text>
            </box>
          </box>
        </Show>
        <Show when={processing()}>
          <box flexDirection="row" gap={1} flexShrink={0}>
            <text fg={theme.text.feedback.info.base}>{SPINNER[0]}</text>
            <text fg={theme.text.base}>{processing()?.stage}</text>
          </box>
        </Show>
      </>
    )
  }

  void loadConfig(paths)
    .then(({ config }) => {
      setPolish(config.voice.polish)
      if (preferences.language || config.voice.language === "auto") return
      return updatePreferences((draft) => {
        draft.language = config.voice.language
      })
    })
    .catch(() => {})

  const microphone = () => preferences.device || "system default"

  async function chooseMicrophone() {
    const devices = await listDevices()
    if (devices.length === 0) {
      await show(context, "Microphones", "No audio devices were reported. Install ffmpeg (Windows/macOS) or alsa-utils (Linux).")
      return
    }
    const selected = await context.ui.dialog.select({
      title: "Choose microphone",
      options: devices.map((device) => ({
        title: device.name,
        value: device.id,
        description: device.platform,
      })),
      current: preferences.device || undefined,
    })
    if (selected === undefined) return
    await updatePreferences((draft) => {
      draft.device = selected
    })
    context.ui.toast.show({ message: `Microphone set to ${selected}.`, variant: "success" })
  }

  async function chooseLanguage(value?: string) {
    const selected =
      value ??
      (await context.ui.dialog.select({
        title: "Language",
        options: VOICE_LANGUAGES.map(([code, name]) => ({
          title: `${name}${code === "auto" ? "" : ` (${code})`}`,
          value: code,
        })),
        current: preferences.language || "auto",
      }))
    if (selected === undefined) return
    const input =
      selected === "custom"
        ? await context.ui.dialog.prompt({
            title: "Other language",
            description: "Every two- or three-letter Whisper language code is accepted.",
            placeholder: "de, es, ja, zh, ...",
            value: preferences.language,
          })
        : selected
    if (input === undefined) return
    const code = languageCode(input)
    if (!code) {
      context.ui.toast.show({ message: `Unknown language "${input}". Use a two- or three-letter Whisper code.`, variant: "warning" })
      return
    }
    await updatePreferences((draft) => {
      draft.language = code
    })
    context.ui.toast.show({
      message:
        code === "ar"
          ? "Language set to Arabic. An experimental Arabic dialectal model is available from /voice."
          : `Language set to ${code}.`,
      variant: "success",
      duration: code === "ar" ? 7000 : 3000,
    })
  }

  async function chooseModel() {
    const models = installedModels(paths).filter((model) => model.installed)
    if (models.length === 0) {
      context.ui.toast.show({ message: "No speech model installed. Run /voice setup first.", variant: "warning" })
      return
    }
    const config = (await loadConfig(paths)).config
    const selected = await context.ui.dialog.select({
      title: "Speech model",
      options: models.map((model) => ({
        title: `${model.id} (${Math.round(model.size / 1024 / 1024)} MB)`,
        value: model.path,
      })),
      current: config.voice.modelPath ?? models.find((model) => model.id === "base")?.path ?? models[0]?.path,
    })
    if (selected === undefined) return
    await updateConfig(paths, (current) => ({ ...current, voice: { ...current.voice, modelPath: selected } }))
    context.ui.toast.show({ message: `Speech model set to ${path.basename(selected)}.`, variant: "success" })
  }

  function selectedPolishModel(config: OcxConfig) {
    if (config.voice.polishModel) return config.voice.polishModel
    const active = context.ui.model.current()
    if (!active) return undefined
    return {
      providerID: active.providerID,
      id: active.modelID,
      ...(active.variant ? { variant: active.variant } : {}),
    }
  }

  function polishModelLabel(config: OcxConfig) {
    const selected = selectedPolishModel(config)
    return selected ? `${selected.providerID}/${selected.id}` : "no active model"
  }

  async function polishWithAi(transcript: string, language: string, config: OcxConfig): Promise<PolishOutcome> {
    if (config.voice.polish !== "ai") return { text: transcript }
    const selected = selectedPolishModel(config)
    if (!selected) {
      return { text: transcript, warning: "AI polish is on, but no model is selected. Open /model or set voice.polishModel." }
    }
    const required = technicalTokens(transcript, config.voice.vocabulary)
    const payload = JSON.stringify({
      prompt: buildPolishPrompt(transcript, language, required),
      model: selected,
    })
    let last = "unknown error"
    for (let attempt = 0; attempt < 2; attempt++) {
      updateProcessing(
        attempt === 0 ? "Polishing transcript" : "Retrying AI polish",
        `${selected.providerID}/${selected.id} · transcript sent to the model provider`,
      )
      try {
        const result = await runOcx(
          ["api", "POST", "/api/experimental/generate/text", "-d", payload],
          { timeoutMs: POLISH_TIMEOUT },
        )
        const generated = JSON.parse(result.stdout) as { data?: { text?: string } }
        if (!generated.data?.text) throw new Error("the generate endpoint returned no text")
        return {
          text: validatePolish(transcript, generated.data.text, required),
          model: `${selected.providerID}/${selected.id}`,
        }
      } catch (cause) {
        last = (cause instanceof Error ? cause.message : String(cause)).slice(0, 240)
        if (last.includes("404") || last.includes("400")) break
        if (attempt === 0) await Bun.sleep(500)
      }
    }
    return {
      text: transcript,
      warning: `AI polish unavailable (${last}); using the locally cleaned transcript.`,
    }
  }

  async function configurePolish(action?: string) {
    const config = (await loadConfig(paths)).config
    const next = action === "on" ? "ai" : action === "off" ? "off" : config.voice.polish === "ai" ? "off" : "ai"
    if (action === "status" || next === config.voice.polish) {
      await show(
        context,
        "AI transcript polish",
        [
          `State: ${config.voice.polish === "ai" ? "on" : "off"}`,
          `Model: ${polishModelLabel(config)}`,
          "When on, only the transcript is sent to the configured model provider for cleanup; audio remains local.",
          "Disable with /voice polish off.",
        ].join("\n"),
      )
      return
    }
    if (next === "ai") {
      const selected = selectedPolishModel(config)
      if (!selected) {
        context.ui.toast.show({
          message: "AI polish needs a model. Choose one with /model or set voice.polishModel.",
          variant: "warning",
          duration: 7000,
        })
        return
      }
      const model = `${selected.providerID}/${selected.id}`
      const confirmed = await context.ui.dialog.confirm({
        title: "Enable AI transcript polish",
        message: `Send voice transcripts to ${model} for spelling, grammar and punctuation cleanup? Audio stays on this machine. The original transcript remains available for review.`,
      })
      if (!confirmed) return
    }
    await updateConfig(paths, (current) => ({ ...current, voice: { ...current.voice, polish: next } }))
    setPolish(next)
    context.ui.toast.show({
      message:
        next === "ai"
          ? `AI polish enabled with ${polishModelLabel((await loadConfig(paths)).config)}. Review still happens before insertion.`
          : "AI polish disabled; transcripts stay local.",
      variant: "success",
      duration: next === "ai" ? 7000 : 3000,
    })
  }

  async function start() {
    if (active) {
      context.ui.toast.show({ message: "Already recording. Run /voice stop to transcribe.", variant: "warning" })
      return
    }
    const config = (await loadConfig(paths)).config
    const engine = resolveEngine(paths, config.voice.enginePath)
    if (!engine) throw new Error('no local whisper.cpp engine found; run "/voice setup base" or configure voice.enginePath')
    const model = resolveModel(paths, config.voice.modelPath)
    if (!model) throw new Error('no local speech model installed; run "/voice setup base"')
    const output = audioTempFile(paths.tmp)
    const limit = Math.max(1, config.voice.maxSeconds)
    const recording = await startRecording({ output, device: preferences.device || undefined, seconds: limit })
    const language = languageCode(preferences.language) ?? languageCode(config.voice.language) ?? "auto"
    const device = recording.device ?? microphone()
    const risky = /webcam|virtual|iriun|stereo mix|loopback/i.test(device)
    active = { recording, language, editor: context.renderer.currentFocusedEditor }
    startMeter(recording.file, `${device} · ${language}`)
    clearAutoStop()
    autoStop = setTimeout(() => {
      context.ui.toast.show({ message: `Recording reached the ${limit}s limit; transcribing.`, variant: "info", duration: 4000 })
      void stop()
    }, limit * 1000)
    context.ui.toast.show({
      message:
        `Recording with ${device} (${language}). Run /voice stop, or it stops automatically after ${limit}s.` +
        (risky ? " This looks like a webcam or virtual microphone; choose the headset or built-in array for better accuracy." : ""),
      variant: risky ? "warning" : "info",
      duration: 8000,
    })
  }

  function stageLabel(stage: "preparing" | "detecting-speech" | "transcribing" | "cleaning") {
    if (stage === "preparing") return "Preparing audio"
    if (stage === "detecting-speech") return "Checking speech"
    if (stage === "transcribing") return "Transcribing locally"
    return "Cleaning transcript"
  }

  async function finish(file: string, language: string, editor: PromptEditor | null): Promise<FinishOutcome> {
    showProcessing("Transcribing locally", "Preparing the local speech engine…")
    try {
      const config = (await loadConfig(paths)).config
      const engine = resolveEngine(paths, config.voice.enginePath)
      if (!engine) throw new Error('no local whisper.cpp engine found; run "/voice setup base"')
      const model = resolveModel(paths, config.voice.modelPath)
      if (!model) throw new Error('no local speech model installed; run "/voice setup base"')
      const prompt = promptForLanguage(language, await projectVocabulary(paths), config.voice.vocabulary)
      const detail = `${model.id} · ${language}${config.voice.polish === "ai" ? " · AI polish on" : ""}`
      updateProcessing("Transcribing locally", detail)
      const result = await transcribe({
        paths,
        audio: file,
        engine,
        model,
        language,
        timeoutMs: transcriptionTimeout(config.voice.maxSeconds),
        threads: Math.min(8, Math.max(1, Math.floor(os.availableParallelism() / 2))),
        vad: config.voice.vad ? resolveVadModel(paths, config.voice.vadModelPath) : undefined,
        vadModel: resolveVadModel(paths, config.voice.vadModelPath),
        vadMinMs: config.voice.vadMinSeconds * 1000,
        prompt,
        normalize: config.voice.normalize,
        autoGain: config.voice.autoGain,
        mixedLanguage: config.voice.mixedLanguage,
        transliterations: config.voice.transliterations,
        decode: config.voice.decode,
        developerVocabulary: config.voice.developerVocabulary,
        onStage: (stage) => updateProcessing(stageLabel(stage), detail),
      })
      if (result.warning) {
        hideProcessing()
        context.ui.toast.show({ message: `${result.warning} The recording was kept; run /voice retry or /voice discard.`, variant: "warning", duration: 9000 })
        return "keep"
      }
      const transcript = result.text.trim()
      if (!transcript) {
        hideProcessing()
        context.ui.toast.show({ message: "No speech was detected. The recording was kept; run /voice retry or /voice discard.", variant: "warning" })
        return "keep"
      }
      const polished = await polishWithAi(transcript, result.language, config)
      hideProcessing()
      if (polished.warning) context.ui.toast.show({ message: polished.warning, variant: "warning", duration: 9000 })
      const boost = (result.stats?.gain ?? 1) >= 4 ? ` Quiet input boosted ${Math.round(20 * Math.log10(result.stats?.gain ?? 1))} dB; raise the microphone level if results are poor.` : ""
      const detected = language === "auto" && result.language !== "auto" ? ` (auto-detected ${result.language})` : ""
      const polishNote = polished.model ? ` AI-polished with ${polished.model}; review the result before inserting.` : ""
      const arabicNote =
        result.language.startsWith("ar") && result.model === "base"
          ? config.voice.polish === "ai"
            ? " Arabic base model with AI polish."
            : " Arabic base model is weak; enable /voice polish or choose small."
          : ""
      const edited = await context.ui.dialog.prompt({
        title: "Voice transcript",
        description: `Language: ${result.language}${detected}.${boost}${polishNote}${arabicNote} Review and edit, then press Enter to insert into the prompt.`,
        value: polished.text,
      })
      if (edited === undefined || !edited.trim()) return "discard"
      if (!insertTranscript(editor ?? context.renderer.currentFocusedEditor, edited.trim())) {
        await show(context, "Voice transcript", edited.trim())
        context.ui.toast.show({ message: "No composer was focused; the recording was kept. Copy the transcript from the dialog or retry.", variant: "warning" })
        return "keep"
      }
      context.ui.toast.show({ message: "Transcript inserted. Nothing was submitted.", variant: "success" })
      return "inserted"
    } finally {
      hideProcessing()
    }
  }

  async function stop() {
    const current = active
    if (!current) {
      context.ui.toast.show({ message: "Not recording. Run /voice to start.", variant: "warning" })
      return
    }
    active = undefined
    clearAutoStop()
    stopMeter()
    showProcessing("Stopping recording", "Finishing audio capture…")
    try {
      await current.recording.stop()
      const outcome = await finish(current.recording.file, current.language, current.editor)
      if (outcome === "keep") {
        if (last && last.file !== current.recording.file) fs.rmSync(last.file, { force: true })
        last = { file: current.recording.file, language: current.language, editor: current.editor }
      } else {
        fs.rmSync(current.recording.file, { force: true })
        if (outcome === "inserted") last = undefined
      }
    } catch (cause) {
      hideProcessing()
      if (last && last.file !== current.recording.file) fs.rmSync(last.file, { force: true })
      last = { file: current.recording.file, language: current.language, editor: current.editor }
      context.ui.toast.show({
        message: `Transcription failed: ${cause instanceof Error ? cause.message : String(cause)}. Run /voice retry or /voice discard.`,
        variant: "error",
        duration: 9000,
      })
    }
  }

  async function retry() {
    if (!last) {
      context.ui.toast.show({ message: "No failed recording to retry.", variant: "warning" })
      return
    }
    const current = last
    try {
      const outcome = await finish(current.file, current.language, current.editor)
      if (outcome !== "keep") {
        fs.rmSync(current.file, { force: true })
        last = undefined
      }
    } catch (cause) {
      hideProcessing()
      context.ui.toast.show({
        message: `Transcription failed: ${cause instanceof Error ? cause.message : String(cause)}. The recording was kept.`,
        variant: "error",
        duration: 9000,
      })
    }
  }

  async function discardLast() {
    if (!last) {
      context.ui.toast.show({ message: "No failed recording to discard.", variant: "warning" })
      return
    }
    fs.rmSync(last.file, { force: true })
    last = undefined
    context.ui.toast.show({ message: "Failed recording discarded.", variant: "info" })
  }

  async function cancel() {
    const current = active
    if (!current) {
      context.ui.toast.show({ message: "Not recording.", variant: "warning" })
      return
    }
    active = undefined
    clearAutoStop()
    stopMeter()
    try {
      await current.recording.stop()
    } catch {}
    fs.rmSync(current.recording.file, { force: true })
    context.ui.toast.show({ message: "Recording discarded.", variant: "info" })
  }

  async function status() {
    const report = await runJson<VoiceStatus>(["voice", "status"])
    const config = (await loadConfig(paths)).config
    await show(
      context,
      "Voice status",
      [
        `Selected microphone: ${microphone()}`,
        `Selected language: ${preferences.language || "auto"}`,
        `Engine: ${report.engine ? `${report.engine.path} (${report.engine.source})` : "not found"}`,
        `Model: ${report.model ? `${report.model.id} (${report.model.path})` : "not installed"}`,
        `AI polish: ${config.voice.polish === "ai" ? "on" : "off"}`,
        `Polish model: ${polishModelLabel(config)}`,
        `Recorder: ${report.recorder.ffmpeg ?? report.recorder.arecord ?? report.recorder.parecord ?? "not found"}`,
        `Ready: ${report.ready ? "yes" : "no"}`,
        ...report.notes.map((note) => `- ${note}`),
      ].join("\n"),
    )
  }

  async function devices() {
    const list = await listDevices()
    if (list.length === 0) {
      await show(context, "Microphones", "No audio devices were reported. Install ffmpeg (Windows/macOS) or alsa-utils (Linux).")
      return
    }
    await show(context, "Microphones", list.map((device) => `${device.id}\n  ${device.name} (${device.platform})`).join("\n\n"))
  }

  async function models() {
    const list = await runJson<VoiceModel[]>(["voice", "models"])
    await show(
      context,
      "Local speech models",
      list.map((model) => `${model.id}: ${model.installed ? "installed" : "not installed"} · ${model.size} bytes · ${model.license}`).join("\n"),
    )
  }

  async function setup(model: string) {
    const confirmed = await context.ui.dialog.confirm({
      title: "Voice setup",
      message: `Download the pinned whisper.cpp engine and the ${model} model? This uses the network.`,
    })
    if (!confirmed) return
    context.ui.toast.show({ message: `Downloading the voice engine and ${model} model. This can take several minutes.`, variant: "info", duration: 6000 })
    const result = await runJson<{ model: string; path: string; engine: { path: string } | null; note?: string }>([
      "voice",
      "setup",
      "--model",
      model,
      "--yes",
    ])
    await show(
      context,
      "Voice setup",
      [
        `Model: ${result.model}`,
        `Model path: ${result.path}`,
        `Engine: ${result.engine?.path ?? "not installed"}`,
        ...(result.note ? [result.note] : []),
      ].join("\n"),
    )
  }

  async function fileTranscription(file: string | undefined, language: string) {
    const editor = context.renderer.currentFocusedEditor
    const filePath = file ?? (await context.ui.dialog.prompt({ title: "Transcribe audio", placeholder: "C:\\path\\to\\audio.wav" }))
    if (!filePath) return
    showProcessing("Transcribing file", path.basename(filePath))
    try {
      const config = (await loadConfig(paths)).config
      const result = await runJson<VoiceResult>(["voice", "transcribe", "--file", filePath, "--language", language])
      if (result.warning) {
        hideProcessing()
        context.ui.toast.show({ message: result.warning, variant: "warning", duration: 9000 })
        return
      }
      const transcript = result.text?.trim()
      if (!transcript) {
        hideProcessing()
        context.ui.toast.show({ message: "No speech was detected.", variant: "warning" })
        return
      }
      const detected = result.language ?? language
      const polished = await polishWithAi(transcript, detected, config)
      hideProcessing()
      if (polished.warning) context.ui.toast.show({ message: polished.warning, variant: "warning", duration: 9000 })
      const polishNote = polished.model ? ` AI-polished with ${polished.model}.` : ""
      const edited = await context.ui.dialog.prompt({
        title: "Transcript",
        description: `Language: ${detected}.${polishNote} Review and edit, then press Enter to insert into the prompt.`,
        value: polished.text,
      })
      if (!edited?.trim()) return
      if (!insertTranscript(editor, edited.trim())) await show(context, "Transcript", edited.trim())
    } finally {
      hideProcessing()
    }
  }

  async function diagnose() {
    context.ui.toast.show({ message: "Recording five seconds for voice diagnosis…", variant: "info", duration: 4000 })
    const result = await runJson<{
      transcription: { text: string; language: string; audioMs: number; stats?: { peak: number; rms: number; clipping: number; silent: boolean } }
      warnings: string[]
    }>(["voice", "diagnose", "--seconds", "5", "--json"])
    const stats = result.transcription.stats
    await show(
      context,
      "Voice diagnosis",
      [
        `Language: ${result.transcription.language}`,
        `Duration: ${result.transcription.audioMs}ms`,
        stats ? `Peak: ${(stats.peak * 100).toFixed(1)}%` : "Peak: unknown",
        stats ? `RMS: ${(stats.rms * 100).toFixed(1)}%` : "RMS: unknown",
        stats ? `Clipping: ${(stats.clipping * 100).toFixed(2)}%` : "Clipping: unknown",
        stats ? `Silent: ${stats.silent}` : "Silent: unknown",
        "",
        result.transcription.text || "(no speech detected)",
        ...result.warnings.map((warning) => `Warning: ${warning}`),
      ].join("\n"),
    )
  }

  async function speak(text: string) {
    const value = text || (await context.ui.dialog.prompt({ title: "Speak text", placeholder: "Text to speak" }))
    if (!value) return
    const result = await runOcx(["voice", "speak", value, "--json"])
    let played = false
    try {
      played = Boolean((JSON.parse(result.stdout) as { played?: boolean }).played)
    } catch {}
    context.ui.toast.show({
      message: played ? "Speech finished." : "Speech file written; no audio player was found.",
      variant: played ? "success" : "warning",
    })
  }

  async function clean() {
    const confirmed = await context.ui.dialog.confirm({
      title: "Clean voice files",
      message: "Delete retained recordings and temporary voice files?",
    })
    if (!confirmed) return
    await runOcx(["voice", "clean", "--yes", "--json"])
    context.ui.toast.show({ message: "Voice files cleaned.", variant: "success" })
  }

  async function menu() {
    const selected = await context.ui.dialog.select({
      title: "Voice",
      options: [
        ...(last
          ? [
              { title: "Retry failed transcription", value: "retry" },
              { title: "Discard failed recording", value: "discard" },
            ]
          : []),
        ...(active
          ? [
              { title: "Stop recording and transcribe", value: "stop", description: `Language: ${active.language}` },
              { title: "Cancel recording", value: "cancel" },
              { title: "Choose microphone", value: "mic", description: microphone() },
              { title: "Choose language", value: "language", description: preferences.language || "auto" },
              { title: `AI transcript polish: ${polish() === "ai" ? "on" : "off"}`, value: "polish" },
              { title: "Voice status", value: "status" },
              { title: "List microphones", value: "devices" },
              { title: "List models", value: "models" },
              { title: "Speak text", value: "speak" },
              { title: "Clean voice files", value: "clean" },
            ]
          : [
              { title: "Start recording", value: "start", description: `Microphone: ${microphone()} · Language: ${preferences.language || "auto"}` },
              { title: "Choose microphone", value: "mic", description: microphone() },
              { title: "Choose language", value: "language", description: preferences.language || "auto" },
              { title: `AI transcript polish: ${polish() === "ai" ? "on" : "off"}`, value: "polish" },
              { title: "Voice status", value: "status" },
              { title: "Choose model", value: "model" },
              { title: "List microphones", value: "devices" },
              { title: "List models", value: "models" },
              { title: "Download engine and model", value: "setup" },
              { title: "Download experimental Arabic model", value: "setup-arabic" },
              { title: "Diagnose microphone", value: "diagnose" },
              { title: "Speak text", value: "speak" },
              { title: "Clean voice files", value: "clean" },
            ]),
      ],
    })
    if (!selected) return
    if (selected === "retry") return retry()
    if (selected === "discard") return discardLast()
    if (selected === "start") return start()
    if (selected === "stop") return stop()
    if (selected === "cancel") return cancel()
    if (selected === "mic") return chooseMicrophone()
    if (selected === "language") return chooseLanguage()
    if (selected === "model") return chooseModel()
    if (selected === "polish") return configurePolish()
    if (selected === "status") return status()
    if (selected === "devices") return devices()
    if (selected === "models") return models()
    if (selected === "setup") return setup("base")
    if (selected === "setup-arabic") return setup("arabic-dialectal")
    if (selected === "diagnose") return diagnose()
    if (selected === "speak") return speak("")
    if (selected === "clean") return clean()
  }

  async function route(input: string | undefined) {
    const args = splitArgs(input ?? "")
    const action = args[0]
    const rest = args.slice(1)
    if (!action) return menu()
    if (action === "start" || action === "record" || action === "dictate") return start()
    if (action === "stop" || action === "finish") return stop()
    if (action === "retry") return retry()
    if (action === "discard") return active ? cancel() : discardLast()
    if (action === "cancel") return cancel()
    if (action === "mic" || action === "microphone") return chooseMicrophone()
    if (action === "language" || action === "lang") return chooseLanguage(rest[0])
    if (action === "model") return chooseModel()
    if (action === "polish") return configurePolish(rest[0])
    if (action === "status") return status()
    if (action === "devices" || action === "device") return devices()
    if (action === "models") return models()
    if (action === "setup") return setup(rest[0] === "tiny" || rest[0] === "small" ? rest[0] : "base")
    if (action === "diagnose") return diagnose()
    if (action === "speak") return speak(rest.join(" "))
    if (action === "clean") return clean()
    if (action === "transcribe") {
      const language = languageCode(rest[0]) ?? languageCode(rest[1]) ?? preferences.language
      const file = languageCode(rest[0]) ? rest[1] : rest[0]
      return fileTranscription(file, language)
    }
    throw new Error(`Unknown /voice subcommand: ${action}. Try /voice for the menu.`)
  }

  async function handle(input: string | undefined) {
    try {
      await route(input)
    } catch (cause) {
      context.ui.toast.show({
        message: cause instanceof Error ? cause.message : String(cause),
        variant: "error",
        duration: 8000,
      })
    }
  }

  async function cleanup() {
    hideProcessing()
    const current = active
    active = undefined
    clearAutoStop()
    stopMeter()
    if (last) {
      fs.rmSync(last.file, { force: true })
      last = undefined
    }
    if (!current) return
    try {
      await current.recording.stop()
    } catch {}
    fs.rmSync(current.recording.file, { force: true })
  }

  return { handle, cleanup, Meter }
}

async function modelList(context: Plugin.Context) {
  context.ui.toast.show({ message: "Loading models…", variant: "info", duration: 3000 })
  const result = await runJson<{ models: ModelEntry[] }>(["model", "list"], 120_000)
  const selected = await context.ui.dialog.select({
    title: `Models (${result.models.length})`,
    placeholder: "Search by provider or model",
    options: result.models.map((model) => {
      const contextWindow = model.limit?.context ? `${Math.round(model.limit.context / 1000)}k context` : "context unknown"
      const cost = model.cost?.[0]?.input !== undefined ? `$${model.cost[0].input}/M input` : "cost unknown"
      return {
        title: `${model.providerID}/${model.id}`,
        value: `${model.providerID}/${model.id}`,
        description: `${contextWindow} · ${cost}${model.capabilities?.tools ? " · tools" : ""}`,
      }
    }),
  })
  if (!selected) return
  const model = result.models.find((item) => `${item.providerID}/${item.id}` === selected)
  if (!model) return
  await show(
    context,
    `${model.providerID}/${model.id}`,
    [
      `Name: ${model.name}`,
      `Context: ${model.limit?.context ?? "unknown"}`,
      `Input cost: ${model.cost?.[0]?.input ?? "unknown"}`,
      `Tools: ${model.capabilities?.tools ? "yes" : "no"}`,
    ].join("\n"),
  )
}

async function handlePair(context: Plugin.Context, input: string | undefined) {
  const args = splitArgs(input ?? "")
  const paths = resolvePaths()
  const action = args[0] ?? "show"
  if (action === "tunnel") {
    await enableTunnel(paths)
    await stopCompanion(paths)
    context.ui.toast.show({ message: "Starting secure OpenTunnel route…", variant: "info", duration: 4000 })
    await spawnCompanion(paths)
    const runtime = await waitForTunnel(paths)
    await show(context, "OCX Remote tunnel", `Address: ${runtime.publicUrl}\n\nRun /pair to create a device code.`)
    return
  }
  if (action === "pending" || action === "approve" || action === "reject") {
    const runtime = await liveRuntime(paths)
    if (!runtime) {
      context.ui.toast.show({ message: "Remote companion is not running. Run /pair first.", variant: "warning" })
      return
    }
    const pending = await listPending(runtime)
    if (pending.length === 0) {
      context.ui.toast.show({ message: "No device is waiting for approval.", variant: "info" })
      return
    }
    const choice = args[1] ?? (await context.ui.dialog.select({
      title: "Pending OCX Remote devices",
      options: pending.map((item) => ({ title: `${item.deviceName} (${item.platform})`, value: item.id, description: item.id })),
    }))
    if (!choice) return
    const request = pending.find((item) => item.id === choice)
    if (!request) return
    if (action === "pending") {
      await show(context, "Pending device", `${request.deviceName}\n${request.platform}\n${request.id}\nRun /pair approve ${request.id} to approve.`)
      return
    }
    if (action === "reject") {
      await rejectPairing(runtime, request.id)
      context.ui.toast.show({ message: "Pairing rejected.", variant: "info" })
      return
    }
    if (!(await context.ui.dialog.confirm({ title: `Approve ${request.deviceName}?`, message: `${request.platform} · ${request.address ?? "unknown address"}\nThis grants the device its configured OCX Remote scopes.`, label: { confirm: "Approve" } }))) return
    const approved = await approvePairing(runtime, request.id)
    await show(context, "OCX Remote device paired", `${approved.device.name}\n${approved.device.id}\nScopes: ${approved.device.scopes.join(", ")}`)
    return
  }
  let config = await readConfig(paths)
  let runtime = await liveRuntime(paths)
  if (!runtime) runtime = await spawnCompanion(paths)
  if (config.mode === "private" && !resolveBind(config).reachable) {
    context.ui.toast.show({ message: "Pairing address is loopback-only. Use /pair tunnel or configure a private address.", variant: "warning", duration: 7000 })
  }
  const offer = await createPairingOffer(paths, runtime)
  const identity = serverIdentity(paths)
  // The optional public-key suffix makes the QR needlessly tall for a terminal.
  // The fingerprint still pins the server; the app verifies the public key from health.
  const uri = `ocx://pair?v=1&u=${encodeURIComponent(offer.publicUrl)}&c=${offer.code}&f=${identity.fingerprint}`
  const page = writePairingPage(paths, uri, {
    publicUrl: offer.publicUrl,
    displayCode: offer.displayCode,
    expiresAt: offer.expiresAt,
    fingerprint: identity.fingerprint,
  })
  const opened = openPairingPage(page)
  await show(
    context,
    "OCX Remote pairing",
    [
      `Address: ${offer.publicUrl}`,
      `Code:    ${offer.displayCode}`,
      `Expires: ${new Date(offer.expiresAt).toLocaleString()}`,
      `Server:  ${identity.fingerprint}`,
      `Page:    ${page}`,
      "",
      opened
        ? "The pairing QR opened in your browser. Scan it with OCX Remote."
        : "Open the pairing page above in a browser and scan its QR.",
      "Then run /pair pending and /pair approve.",
    ].join("\n"),
  )
}

export type ActivityEntry = { time?: unknown; event?: unknown; id?: unknown; projectID?: unknown }
export type ActivityWorkflow = { id: string; phase: string; task: string; updatedAt: string }

/** Plain-text activity projection; never include audit payloads or secrets. */
export function formatActivity(events: readonly ActivityEntry[], workflows: readonly ActivityWorkflow[] = []): string {
  const lines: string[] = []
  const recent = events.slice(-12).reverse()
  if (recent.length > 0) {
    lines.push("Recent audit events")
    for (const entry of recent) {
      const time = typeof entry.time === "string" ? entry.time : "unknown-time"
      const event = typeof entry.event === "string" ? entry.event : "unknown"
      const id = typeof entry.id === "string" ? ` (${entry.id})` : ""
      lines.push(`${time}  ${event}${id}`)
    }
  }
  if (workflows.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("Recent workflows")
    for (const workflow of workflows.slice(0, 8)) {
      lines.push(`${workflow.updatedAt}  ${workflow.id}  ${workflow.phase}  ${workflow.task}`)
    }
  }
  if (lines.length === 0) {
    return "No OCX activity recorded yet.\nRun /ocx doctor, /ocx workflow list, or a project command, then open /ocx activity again."
  }
  return lines.join("\n")
}

function recentWorkflows(): ActivityWorkflow[] {
  const dir = path.join(resolvePaths().state, "workflows")
  try {
    return fs.readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .flatMap((file) => {
        try {
          const value = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as Partial<ActivityWorkflow>
          if (typeof value.id !== "string" || typeof value.phase !== "string" || typeof value.task !== "string" || typeof value.updatedAt !== "string") return []
          return [{ id: value.id, phase: value.phase, task: value.task, updatedAt: value.updatedAt }]
        } catch {
          return []
        }
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 8)
  } catch {
    return []
  }
}

export function commandHelp(accessible = ACCESSIBLE_TUI) {
  return [
    "/pair                          Show a phone pairing code, address and QR",
    "/pair pending|approve|reject    Review or approve a scanned device",
    "/update                        Check the signed OCX release channel",
    "/voice                         Start/stop recording, choose microphone and language",
    "/voice stop                    Stop and transcribe (keyboard-friendly)",
    "/ocx doctor                    Diagnose the installation",
    "/ocx index build|status|search Build or query the project index",
    "/ocx memory list|remember|search",
    "/ocx security audit|secrets|deps",
    "/ocx verify --dry-run          Project verification plan",
    "/ocx model list|recommend      Model metadata",
    "/ocx workflow list|start      Durable engineering checkpoints",
    "/ocx workflow run ID --yes    Run an approved external agent checkpoint",
    "/ocx activity                  Recent audit events and workflows",
    "/ocx eval list|run             Evaluation lab",
    "/ocx config show               OCX configuration",
    "/ocx upstream status           Pinned upstream baseline",
    "/ocx help                      This command list",
    "",
    "/ocx <any command>             Runs the OCX CLI and shows the output",
    "",
    accessible
      ? "Accessibility mode: waveform bars are hidden; voice status is text. Use /voice stop instead of clicking."
      : "Tip: set OCX_TUI_ACCESSIBLE=1 for text-only voice status and /voice stop hints.",
  ].join("\n")
}

async function handleOcx(context: Plugin.Context, input: string | undefined) {
  const args = splitArgs(input ?? "")
  if (args.length === 0) {
    await show(context, "OCX commands", commandHelp())
    return
  }
  if (args[0] === "help") {
    await show(context, "OCX commands", commandHelp())
    return
  }
  if (args[0] === "update" && !args.includes("--check") && !args.includes("--stage") && !args.includes("--rollback")) {
    await show(context, "OCX update", "Run `ocx update` from a terminal. Activating an update while the TUI is running is not supported.")
    return
  }
  if (args[0] === "native") {
    await show(context, "OCX native", "Run `ocx native ...` from a terminal; launching another TUI from the TUI is not supported.")
    return
  }
  if (args[0] === "model" && args[1] === "list" && args.length === 2) return modelList(context)
  if (args[0] === "activity") {
    await show(context, "OCX activity", formatActivity(readAudit(resolvePaths(), 100), recentWorkflows()))
    return
  }
  const result = await runOcx(args, { allowFailure: true })
  const text = [result.stdout, result.stderr].filter(Boolean).join("\n\n") || `(exit ${result.code})`
  await show(context, `ocx ${args.join(" ")}`, text)
  if (result.code !== 0) context.ui.toast.show({ message: `Command exited with code ${result.code}. Run /ocx doctor for recovery.`, variant: "warning" })
}

function forward(context: Plugin.Context, name: string, title: string, description: string, defaultArgs = ""): KeymapCommand {
  return {
    id: `ocx.${name}`,
    title,
    description,
    group: "OCX",
    palette: true,
    slash: { name, arguments: true },
    run: (input) => handleOcx(context, [name, input?.trim() || defaultArgs].filter(Boolean).join(" ")),
  }
}

const UPDATE_CHECK_INTERVAL_MS = 12 * 60 * 60_000
let updateNoticeStarted = false

type UpdateNoticeCache = {
  checkedAt?: number
  latest?: string
  available?: boolean
  notified?: string
}

/**
 * Check the OCX-owned release channel in the background and notify once per
 * version. The upstream OpenCode updater is disabled for OCX processes, so
 * this is the only update notification the TUI shows.
 */
async function notifyOcxUpdate(context: Plugin.Context) {
  if (updateNoticeStarted) return
  updateNoticeStarted = true
  const paths = resolvePaths()
  const cacheFile = path.join(paths.cache, "update-check.json")
  let cache: UpdateNoticeCache | undefined
  try {
    cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as UpdateNoticeCache
  } catch {}
  const persist = (value: UpdateNoticeCache) => {
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true })
      fs.writeFileSync(cacheFile, JSON.stringify(value) + "\n", { mode: 0o600 })
    } catch {}
  }
  const fresh = typeof cache?.checkedAt === "number" && Date.now() - cache.checkedAt < UPDATE_CHECK_INTERVAL_MS
  if (fresh) {
    if (cache?.available && cache.latest && cache.notified !== cache.latest) {
      context.ui.toast.show({ message: `OCX ${cache.latest} is available. Run /update to review.`, variant: "info", duration: 9000 })
      persist({ ...cache, notified: cache.latest })
    }
    return
  }
  try {
    const loaded = await loadConfig(paths)
    const check = await checkUpdate({ paths, config: loaded.config })
    const next: UpdateNoticeCache = {
      checkedAt: Date.now(),
      latest: check.latest,
      available: check.updateAvailable,
      notified: cache?.notified,
    }
    if (check.updateAvailable) {
      context.ui.toast.show({ message: `OCX ${check.latest} is available. Run /update to review.`, variant: "info", duration: 9000 })
      next.notified = check.latest
    }
    persist(next)
  } catch {
    // No configured/unreachable channel is not a TUI error; /update reports details.
  }
}

export const ocxTuiPlugins = process.env.OCX_NATIVE === "1" ? [] : [
  Plugin.define({
    id: "opencode.ocx",
    setup(context) {
      const voice = createVoice(context)
      context.ui.slot({
        append: "prompt.footer.status",
        render: () => voice.Meter(),
      })
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "ocx.voice",
            title: "Voice",
            description: "Local dictation, transcription, setup and speech output",
            group: "OCX",
            palette: true,
            slash: { name: "voice", arguments: true },
            run: (input) => voice.handle(input),
          },
          {
            id: "ocx.pair",
            title: "OCX Remote pairing",
            description: "Show the phone pairing address, code and QR",
            group: "OCX",
            palette: true,
            slash: { name: "pair", arguments: true },
            run: (input) => handlePair(context, input),
          },
          {
            id: "ocx.command",
            title: "OCX commands",
            description: "Run any OCX command from the TUI",
            group: "OCX",
            palette: true,
            slash: { name: "ocx", arguments: true },
            run: (input) => handleOcx(context, input),
          },
          forward(context, "index", "OCX index", "Build, search and explain the local project index", "status"),
          forward(context, "memory", "OCX memory", "Project-scoped persistent memory", "list"),
          forward(context, "security", "OCX security", "Secret scanning, dependencies, audits and sandbox status", "audit"),
          forward(context, "verify", "OCX verify", "Run project verification and show evidence", "--dry-run"),
          forward(context, "doctor", "OCX doctor", "Diagnose the OCX installation"),
          forward(context, "eval", "OCX eval", "Run and compare the evaluation lab", "list"),
          forward(context, "model", "OCX models", "List and recommend models, run benchmarks", "list"),
          forward(context, "workflow", "OCX workflow", "Start, inspect, checkpoint, resume or cancel durable workflows", "list"),
          forward(context, "config", "OCX config", "Inspect and edit OCX configuration", "show"),
          forward(context, "upstream", "OCX upstream", "Inspect the pinned upstream baseline", "status"),
          forward(context, "update", "OCX update", "Check the signed OCX release channel", "--check"),
        ],
      }))
      void notifyOcxUpdate(context)
      return () => voice.cleanup()
    },
  }),
  completionPlugin,
]
