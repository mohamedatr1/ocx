import crypto from "node:crypto"
import path from "node:path"
import { OcxError } from "../util/errors.js"
import { chmodPrivate, ensurePrivateTempDir } from "../util/fs.js"
import { run, which } from "../util/process.js"

export type Recorder = { kind: "ffmpeg" | "arecord" | "parecord"; path: string }

export function detectRecorder(): Recorder | undefined {
  if (process.platform === "linux") {
    const arecord = which("arecord")
    if (arecord) return { kind: "arecord", path: arecord }
    const parecord = which("parecord")
    if (parecord) return { kind: "parecord", path: parecord }
  }
  const ffmpeg = which("ffmpeg")
  if (ffmpeg) return { kind: "ffmpeg", path: ffmpeg }
  const arecord = which("arecord")
  if (arecord) return { kind: "arecord", path: arecord }
  const parecord = which("parecord")
  if (parecord) return { kind: "parecord", path: parecord }
  return undefined
}

export type AudioDevice = { name: string; id: string; platform: string }

export async function listDevices(recorder = detectRecorder()): Promise<AudioDevice[]> {
  if (!recorder) return []
  if (recorder.kind === "ffmpeg" && process.platform === "win32") {
    const result = await run(recorder.path, ["-hide_banner", "-list_devices", "true", "-f", "dshow", "-i", "dummy"], {
      timeoutMs: 20_000,
    })
    return [...result.stderr.matchAll(/"([^"]+)"\s+\(audio\)/g)].map((match) => ({
      name: match[1] ?? "unknown",
      id: match[1] ?? "unknown",
      platform: "dshow",
    }))
  }
  if (recorder.kind === "ffmpeg" && process.platform === "darwin") {
    const result = await run(recorder.path, ["-hide_banner", "-f", "avfoundation", "-list_devices", "true", "-i", ""], {
      timeoutMs: 20_000,
    })
    return [...result.stderr.matchAll(/\[(\d+)\]\s+([^\r\n]+)/g)].map((match) => ({
      name: match[2]?.trim() ?? "unknown",
      id: match[1] ?? "0",
      platform: "avfoundation",
    }))
  }
  if (process.platform === "linux") {
    if (recorder.kind === "arecord" || which("arecord")) {
      const result = await run(which("arecord") ?? recorder.path, ["-l"], { timeoutMs: 10_000 })
      return [...result.stdout.matchAll(/card\s+(\d+):\s+([^,]+),\s+device\s+(\d+):\s+([^\r\n]+)/g)].map((match) => ({
        name: `${match[2]?.trim()} / ${match[4]?.trim()}`,
        id: `hw:${match[1]},${match[3]}`,
        platform: "alsa",
      }))
    }
    const pactl = which("pactl")
    if (pactl) {
      const result = await run(pactl, ["list", "short", "sources"], { timeoutMs: 10_000 })
      return result.stdout
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => line.split(/\s+/))
        .filter((fields) => fields.length >= 2 && fields[1] && fields[1] !== "monitor")
        .map((fields) => ({ name: fields[1] ?? "source", id: fields[1] ?? "default", platform: "pulse" }))
    }
    return []
  }
  if (recorder.kind === "arecord") {
    const result = await run(recorder.path, ["-l"], { timeoutMs: 10_000 })
    return [...result.stdout.matchAll(/card\s+(\d+):\s+([^,]+),\s+device\s+(\d+):\s+([^\r\n]+)/g)].map((match) => ({
      name: `${match[2]?.trim()} / ${match[4]?.trim()}`,
      id: `hw:${match[1]},${match[3]}`,
      platform: "alsa",
    }))
  }
  return []
}

export type RecordOptions = {
  readonly output: string
  readonly seconds: number
  readonly device?: string
  readonly recorder?: Recorder
}

export type RecorderArgsOptions = {
  readonly kind: Recorder["kind"]
  readonly platform?: NodeJS.Platform
  readonly device?: string
  readonly seconds?: number
  readonly output: string
}

/** Pure platform dispatch so Linux never receives macOS avfoundation arguments. */
export function recorderArgs(options: RecorderArgsOptions): string[] {
  const platform = options.platform ?? process.platform
  if (options.kind === "ffmpeg") {
    const input =
      platform === "win32"
        ? ["-f", "dshow", "-i", `audio=${options.device ?? ""}`]
        : platform === "darwin"
          ? ["-f", "avfoundation", "-i", `:${options.device ?? "0"}`]
          : options.device?.startsWith("hw:")
            ? ["-f", "alsa", "-i", options.device]
            : ["-f", "pulse", "-i", options.device || "default"]
    const duration = options.seconds ? ["-t", String(options.seconds)] : []
    return ["-hide_banner", "-loglevel", "error", ...input, ...duration, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", "-y", options.output]
  }
  if (options.kind === "arecord") {
    const duration = options.seconds ? ["-d", String(options.seconds)] : []
    return ["-D", options.device ?? "default", "-f", "S16_LE", "-r", "16000", "-c", "1", ...duration, options.output]
  }
  return ["--device", options.device || "default", "--format=s16le", "--rate=16000", "--channels=1", "--file-format=wav", options.output]
}

export async function record(options: RecordOptions) {
  const recorder = options.recorder ?? detectRecorder()
  if (!recorder) {
    throw new OcxError(
      "voice-recorder",
      "no supported audio recorder found. Install ffmpeg (Windows/macOS) or alsa-utils/pipewire (Linux).",
      3,
    )
  }
  ensurePrivateTempDir(path.dirname(options.output))
  const seconds = Math.max(1, Math.min(3_600, options.seconds))
  const device =
    recorder.kind === "ffmpeg" && process.platform === "win32" && !options.device
      ? (await listDevices(recorder))[0]?.id
      : options.device
  if (recorder.kind === "ffmpeg" && process.platform === "win32" && !device) {
    throw new OcxError("voice-device", 'no DirectShow audio device found; run "ocx voice devices"', 3)
  }
  if (recorder.kind !== "parecord") {
    const args = recorderArgs({ kind: recorder.kind, device, seconds, output: options.output })
    const result = await run(recorder.path, args, { timeoutMs: seconds * 1000 + 10_000 })
    if (result.code !== 0) throw new OcxError("voice-record", `${recorder.kind} failed: ${result.stderr.slice(0, 800)}`, 1)
    chmodPrivate(options.output)
    return { file: options.output, seconds, recorder: recorder.kind, device: device ?? "default" }
  }
  const child = Bun.spawn({ cmd: [recorder.path, ...recorderArgs({ kind: "parecord", device, output: options.output })], stdout: "ignore", stderr: "pipe" })
  const stderr = new Response(child.stderr).text()
  const exitedEarly = await Promise.race([
    Bun.sleep(seconds * 1000).then(() => false),
    child.exited.then(() => true),
  ])
  if (exitedEarly) {
    const code = await child.exited
    const detail = await stderr
    throw new OcxError("voice-record", `parecord exited early with code ${code}: ${detail.slice(0, 800)}`, 1)
  }
  child.kill("SIGINT")
  const code = await child.exited
  if (code !== 0 && code !== 130) throw new OcxError("voice-record", `parecord failed with code ${code}`, 1)
  chmodPrivate(options.output)
  return { file: options.output, seconds, recorder: recorder.kind, device: device ?? "default" }
}

export type ActiveRecording = {
  readonly file: string
  readonly recorder: string
  readonly device?: string
  readonly stop: () => Promise<void>
}

export async function startRecording(options: {
  output: string
  device?: string
  seconds?: number
  recorder?: Recorder
}): Promise<ActiveRecording> {
  const recorder = options.recorder ?? detectRecorder()
  if (!recorder) {
    throw new OcxError(
      "voice-recorder",
      "no supported audio recorder found. Install ffmpeg (Windows/macOS) or alsa-utils/pipewire (Linux).",
      3,
    )
  }
  ensurePrivateTempDir(path.dirname(options.output))
  const device =
    recorder.kind === "ffmpeg" && process.platform === "win32" && !options.device
      ? (await listDevices(recorder))[0]?.id
      : options.device
  if (recorder.kind === "ffmpeg" && process.platform === "win32" && !device) {
    throw new OcxError("voice-device", 'no DirectShow audio device found; run "ocx voice devices"', 3)
  }
  const command = recorderArgs({ kind: recorder.kind, device, seconds: options.seconds, output: options.output })
  const child = Bun.spawn({
    cmd: [recorder.path, ...command],
    stdin: "pipe",
    stdout: "ignore",
    stderr: "pipe",
  })
  const stderr = new Response(child.stderr).text()
  let stopped = false
  const stop = async () => {
    if (stopped) return
    stopped = true
    try {
      if (recorder.kind === "ffmpeg") child.stdin.write("q")
      else child.kill("SIGINT")
    } catch {}
    const first = await Promise.race([
      child.exited,
      Bun.sleep(5_000).then(() => undefined),
    ])
    if (first === undefined) {
      child.kill("SIGKILL")
      await Promise.race([child.exited, Bun.sleep(2_000)])
    }
    const code = await child.exited
    const detail = await stderr
    if (code !== 0 && code !== 130 && code !== 255) {
      throw new OcxError("voice-record", `${recorder.kind} failed with code ${code}: ${detail.slice(0, 800)}`, 1)
    }
    chmodPrivate(options.output)
  }
  return { file: options.output, recorder: recorder.kind, device: device ?? "default", stop }
}

export function audioTempFile(dir: string, extension = ".wav") {
  ensurePrivateTempDir(dir)
  return path.join(dir, `recording-${process.pid}-${crypto.randomBytes(8).toString("hex")}${extension}`)
}
