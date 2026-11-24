import { OcxError } from "./errors.js"

export type RunOptions = {
  readonly cwd?: string
  readonly env?: Record<string, string | undefined>
  readonly timeoutMs?: number
  readonly maxOutputBytes?: number
  readonly stdin?: string
}

export type RunResult = {
  readonly command: string
  readonly args: readonly string[]
  readonly code: number
  readonly signal: string | null
  readonly stdout: string
  readonly stderr: string
  readonly timedOut: boolean
  readonly truncated: boolean
  readonly durationMs: number
}

const DEFAULT_MAX_OUTPUT = 2 * 1024 * 1024

export async function run(command: string, args: readonly string[], options: RunOptions = {}): Promise<RunResult> {
  const started = performance.now()
  const max = options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT
  const proc = Bun.spawn({
    cmd: [command, ...args],
    cwd: options.cwd,
    env: options.env ?? process.env,
    stdin: options.stdin === undefined ? "ignore" : new TextEncoder().encode(options.stdin),
    stdout: "pipe",
    stderr: "pipe",
  })
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    proc.kill("SIGTERM")
    setTimeout(() => proc.kill("SIGKILL"), 1_500).unref?.()
  }, options.timeoutMs ?? 120_000)
  const [stdout, stderr] = await Promise.all([readCapped(proc.stdout, max), readCapped(proc.stderr, max)])
  const code = await proc.exited
  clearTimeout(timeout)
  return {
    command,
    args,
    code,
    signal: proc.signalCode === null ? null : String(proc.signalCode),
    stdout: stdout.text,
    stderr: stderr.text,
    timedOut,
    truncated: stdout.truncated || stderr.truncated,
    durationMs: Math.round(performance.now() - started),
  }
}

export async function runOrThrow(command: string, args: readonly string[], options: RunOptions = {}) {
  const result = await run(command, args, options)
  if (result.code !== 0) {
    throw new OcxError(
      "command-failed",
      `${command} ${args.join(" ")} exited with code ${result.code}${result.timedOut ? " after timing out" : ""}`,
      1,
      { stderr: result.stderr.slice(0, 4_000) },
    )
  }
  return result
}

export function which(command: string) {
  return Bun.which(command) ?? undefined
}

async function readCapped(stream: ReadableStream<Uint8Array>, max: number) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let text = ""
  let bytes = 0
  let truncated = false
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes <= max) text += decoder.decode(value, { stream: true })
    else truncated = true
  }
  text += decoder.decode()
  return { text, truncated }
}
