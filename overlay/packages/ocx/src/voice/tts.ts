import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { OcxError } from "../util/errors.js"
import { chmodPrivate, ensurePrivateTempDir } from "../util/fs.js"
import { run, which } from "../util/process.js"

export type TtsConfig = {
  readonly enginePath?: string
  readonly modelPath?: string
}

export async function speak(text: string, options: TtsConfig & { tmpDir: string; play?: boolean }) {
  const engine = options.enginePath ?? which("piper") ?? undefined
  if (!engine) {
    throw new OcxError("tts-engine", 'Piper was not found. Install Piper and set "voice.tts.enginePath" to use speech output.', 3)
  }
  if (!options.modelPath || !fs.existsSync(options.modelPath)) {
    throw new OcxError("tts-model", 'No Piper voice model is configured. Set "voice.tts.modelPath" to a verified .onnx voice.', 3)
  }
  ensurePrivateTempDir(options.tmpDir)
  const output = path.join(options.tmpDir, `speech-${process.pid}-${crypto.randomBytes(8).toString("hex")}.wav`)
  const result = await run(engine, ["--model", options.modelPath, "--output_file", output], {
    stdin: text,
    timeoutMs: 120_000,
  })
  if (result.code !== 0) throw new OcxError("tts-failed", `Piper failed: ${result.stderr.slice(0, 800)}`, 1)
  if (!fs.existsSync(output)) throw new OcxError("tts-failed", "Piper did not produce an audio file", 1)
  chmodPrivate(output)
  const played = options.play === false ? false : await playFile(output)
  return { file: output, played }
}

export async function playFile(file: string) {
  const player =
    process.platform === "win32"
      ? which("ffplay") ?? undefined
      : process.platform === "darwin"
        ? which("afplay") ?? undefined
        : which("aplay") ?? which("paplay") ?? undefined
  if (!player) return false
  const args = /[\\/]ffplay(?:\.exe)?$/.test(player) ? ["-nodisp", "-autoexit", "-loglevel", "error", file] : [file]
  const result = await run(player, args, { timeoutMs: 120_000 })
  return result.code === 0
}
