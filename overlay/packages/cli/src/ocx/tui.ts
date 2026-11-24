import path from "node:path"
import type { KeymapCommand } from "@opencode/plugin/tui/context"
import { Plugin } from "@opencode/plugin/tui"

type CommandResult = { code: number; stdout: string; stderr: string }
type Invocation = { command: string; prefix: string[] }

type VoiceStatus = {
  engine?: { path: string; source: string } | null
  model?: { id: string; path: string } | null
  recorder: { ffmpeg?: string; arecord?: string; parecord?: string }
  ready: boolean
  notes: string[]
}

type VoiceDevice = { name: string; id: string; platform: string }
type VoiceModel = { id: string; installed: boolean; size: number; license: string; path: string }
type VoiceResult = {
  text: string
  raw?: string
  suggestions?: { from: string; to: string; confidence: string; distance: number }[]
  keptAudio?: string | null
}

const DEFAULT_TIMEOUT = 30 * 60_000
const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]/g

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
  return value.length > 12_000 ? `${value.slice(0, 12_000)}\n\n… output truncated` : value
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

async function voiceDictate(context: Plugin.Context, seconds: number, language: string) {
  const editor = context.renderer.currentFocusedEditor
  context.ui.toast.show({ message: `Recording ${seconds}s (${language}). Speak now.`, variant: "info", duration: 4000 })
  const result = await runJson<VoiceResult>(
    ["voice", "dictate", "--seconds", String(seconds), "--language", language, "--yes"],
    (seconds + 180) * 1000,
  )
  const transcript = result.text?.trim()
  if (!transcript) {
    context.ui.toast.show({ message: "No speech was detected.", variant: "warning" })
    return
  }
  const edited = await context.ui.dialog.prompt({
    title: "Voice transcript",
    description: "Review and edit the transcript, then press Enter to insert it into the prompt.",
    value: transcript,
  })
  if (edited === undefined) return
  if (!edited.trim()) return
  if (!insertTranscript(editor, edited.trim())) {
    await show(context, "Voice transcript", edited.trim())
    context.ui.toast.show({ message: "No composer was focused; copy the transcript from the dialog.", variant: "warning" })
    return
  }
  context.ui.toast.show({ message: "Transcript inserted. Nothing was submitted.", variant: "success" })
  if (result.keptAudio) context.ui.toast.show({ message: `Audio retained at ${result.keptAudio}`, variant: "info" })
}

async function voiceStatus(context: Plugin.Context) {
  const status = await runJson<VoiceStatus>(["voice", "status"])
  const lines = [
    `Engine: ${status.engine ? `${status.engine.path} (${status.engine.source})` : "not found"}`,
    `Model: ${status.model ? `${status.model.id} (${status.model.path})` : "not installed"}`,
    `Recorder: ${status.recorder.ffmpeg ?? status.recorder.arecord ?? status.recorder.parecord ?? "not found"}`,
    `Ready: ${status.ready ? "yes" : "no"}`,
    ...status.notes.map((note) => `- ${note}`),
  ]
  await show(context, "Voice status", lines.join("\n"))
}

async function voiceDevices(context: Plugin.Context) {
  const devices = await runJson<VoiceDevice[]>(["voice", "devices"])
  if (devices.length === 0) {
    await show(context, "Microphones", "No audio devices were reported. Install ffmpeg (Windows/macOS) or alsa-utils (Linux).")
    return
  }
  await show(
    context,
    "Microphones",
    devices.map((device) => `${device.id}\n  ${device.name} (${device.platform})`).join("\n\n"),
  )
}

async function voiceModels(context: Plugin.Context) {
  const models = await runJson<VoiceModel[]>(["voice", "models"])
  await show(
    context,
    "Local speech models",
    models.map((model) => `${model.id}: ${model.installed ? "installed" : "not installed"} · ${model.size} bytes · ${model.license}`).join("\n"),
  )
}

async function voiceSetup(context: Plugin.Context, model: string) {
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

async function voiceTranscribe(context: Plugin.Context, file: string | undefined, language: string) {
  const editor = context.renderer.currentFocusedEditor
  const filePath = file ?? (await context.ui.dialog.prompt({ title: "Transcribe audio", placeholder: "C:\\path\\to\\audio.wav" }))
  if (!filePath) return
  const result = await runJson<VoiceResult>(["voice", "transcribe", "--file", filePath, "--language", language])
  const transcript = result.text?.trim()
  if (!transcript) {
    context.ui.toast.show({ message: "No speech was detected.", variant: "warning" })
    return
  }
  const edited = await context.ui.dialog.prompt({
    title: "Transcript",
    description: "Review and edit, then press Enter to insert it into the prompt.",
    value: transcript,
  })
  if (!edited?.trim()) return
  if (!insertTranscript(editor, edited.trim())) await show(context, "Transcript", edited.trim())
}

async function voiceSpeak(context: Plugin.Context, text: string) {
  const value = text || (await context.ui.dialog.prompt({ title: "Speak text", placeholder: "Text to speak" }))
  if (!value) return
  await runOcx(["voice", "speak", value, "--json"])
  context.ui.toast.show({ message: "Speech finished.", variant: "success" })
}

async function voiceClean(context: Plugin.Context) {
  const confirmed = await context.ui.dialog.confirm({
    title: "Clean voice files",
    message: "Delete retained recordings and temporary voice files?",
  })
  if (!confirmed) return
  await runOcx(["voice", "clean", "--yes", "--json"])
  context.ui.toast.show({ message: "Voice files cleaned.", variant: "success" })
}

async function handleVoice(context: Plugin.Context, input: string | undefined) {
  const args = splitArgs(input ?? "")
  const action = args[0]
  if (!action) {
    const selected = await context.ui.dialog.select({
      title: "Voice",
      options: [
        { title: "Dictate 10s · English", value: "dictate-en", description: "Record, transcribe, review, insert" },
        { title: "Dictate 10s · French", value: "dictate-fr" },
        { title: "Dictate 10s · Arabic", value: "dictate-ar" },
        { title: "Voice status", value: "status" },
        { title: "List microphones", value: "devices" },
        { title: "List models", value: "models" },
        { title: "Download engine and model", value: "setup" },
        { title: "Speak text", value: "speak" },
        { title: "Clean voice files", value: "clean" },
      ],
    })
    if (!selected) return
    if (selected === "dictate-en") return voiceDictate(context, 10, "en")
    if (selected === "dictate-fr") return voiceDictate(context, 10, "fr")
    if (selected === "dictate-ar") return voiceDictate(context, 10, "ar")
    if (selected === "status") return voiceStatus(context)
    if (selected === "devices") return voiceDevices(context)
    if (selected === "models") return voiceModels(context)
    if (selected === "setup") return voiceSetup(context, "base")
    if (selected === "speak") return voiceSpeak(context, "")
    if (selected === "clean") return voiceClean(context)
    return
  }
  const rest = args.slice(1)
  if (action === "status") return voiceStatus(context)
  if (action === "devices" || action === "device") return voiceDevices(context)
  if (action === "models") return voiceModels(context)
  if (action === "setup") return voiceSetup(context, rest[0] === "tiny" || rest[0] === "small" ? rest[0] : "base")
  if (action === "clean") return voiceClean(context)
  if (action === "speak") return voiceSpeak(context, rest.join(" "))
  if (action === "transcribe") {
    const language = rest.find((item) => ["auto", "ar", "en", "fr"].includes(item)) ?? "auto"
    const file = rest.find((item) => !["auto", "ar", "en", "fr"].includes(item))
    return voiceTranscribe(context, file, language)
  }
  if (action === "dictate") {
    const seconds = Number(rest.find((item) => /^\d+$/.test(item)) ?? 10)
    const language = rest.find((item) => ["auto", "ar", "en", "fr"].includes(item)) ?? "en"
    return voiceDictate(context, Math.max(1, Math.min(3600, Number.isFinite(seconds) ? seconds : 10)), language)
  }
  throw new Error(`Unknown /voice subcommand: ${action}. Try /voice for the menu.`)
}

async function handleOcx(context: Plugin.Context, input: string | undefined) {
  const args = splitArgs(input ?? "")
  if (args.length === 0) {
    await show(
      context,
      "OCX commands",
      [
        "/voice                         Voice dictation and setup",
        "/ocx doctor                    Diagnose the installation",
        "/ocx index build|status|search Build or query the project index",
        "/ocx memory list|remember|search",
        "/ocx security audit|secrets|deps",
        "/ocx verify --dry-run          Project verification plan",
        "/ocx model list|recommend      Model metadata",
        "/ocx eval list|run             Evaluation lab",
        "/ocx config show               OCX configuration",
        "/ocx upstream status           Pinned upstream baseline",
        "",
        "/ocx <any command>             Runs the OCX CLI and shows the output",
      ].join("\n"),
    )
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
  const result = await runOcx(args, { allowFailure: true })
  const text = [result.stdout, result.stderr].filter(Boolean).join("\n\n") || `(exit ${result.code})`
  await show(context, `ocx ${args.join(" ")}`, text)
  if (result.code !== 0) context.ui.toast.show({ message: `Command exited with code ${result.code}`, variant: "warning" })
}

function forward(context: Plugin.Context, name: string, title: string, description: string): KeymapCommand {
  return {
    id: `ocx.${name}`,
    title,
    description,
    group: "OCX",
    palette: true,
    slash: { name, arguments: true },
    run: (input) => handleOcx(context, [name, input].filter(Boolean).join(" ")),
  }
}

export const ocxTuiPlugins = [
  Plugin.define({
    id: "opencode.ocx",
    setup(context) {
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
            run: (input) => handleVoice(context, input),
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
          forward(context, "index", "OCX index", "Build, search and explain the local project index"),
          forward(context, "memory", "OCX memory", "Project-scoped persistent memory"),
          forward(context, "security", "OCX security", "Secret scanning, dependencies, audits and sandbox status"),
          forward(context, "verify", "OCX verify", "Run project verification and show evidence"),
          forward(context, "doctor", "OCX doctor", "Diagnose the OCX installation"),
          forward(context, "eval", "OCX eval", "Run and compare the evaluation lab"),
          forward(context, "model", "OCX models", "List and recommend models, run benchmarks"),
          forward(context, "config", "OCX config", "Inspect and edit OCX configuration"),
          forward(context, "upstream", "OCX upstream", "Inspect the pinned upstream baseline"),
        ],
      }))
    },
  }),
]
