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

/**
 * Environment allowlist for child processes. Verification commands must not
 * inherit provider API keys, cloud credentials, SSH agents or other ambient
 * secrets from the parent OCX process.
 */
const ENV_ALLOWLIST = new Set([
  "PATH",
  "PATHEXT",
  "COMSPEC",
  "SYSTEMROOT",
  "SYSTEMDRIVE",
  "WINDIR",
  "PROCESSOR_ARCHITECTURE",
  "NUMBER_OF_PROCESSORS",
  "OS",
  "TEMP",
  "TMP",
  "TMPDIR",
  "HOME",
  "USER",
  "LOGNAME",
  "TZ",
  "PWD",
  "XDG_CACHE_HOME",
  "XDG_CONFIG_HOME",
  "XDG_DATA_HOME",
  "XDG_STATE_HOME",
  "USERPROFILE",
  "HOMEDRIVE",
  "HOMEPATH",
  "APPDATA",
  "LOCALAPPDATA",
  "PROGRAMDATA",
  "PROGRAMFILES",
  "PROGRAMFILES(X86)",
  "COMMONPROGRAMFILES",
  "SHELL",
  "LANG",
  "LANGUAGE",
  "LC_ALL",
  "LC_CTYPE",
  "TERM",
  "COLORTERM",
  "NO_COLOR",
  "CI",
  "BUN_INSTALL",
  "BUN_INSTALL_BIN",
  "BUN_INSTALL_CACHE_DIR",
  "PNPM_HOME",
  "VOLTA_HOME",
  "NVM_HOME",
  "NVM_SYMLINK",
])

export function safeEnvironment(source: Record<string, string | undefined> = process.env) {
  const result: Record<string, string> = {}
  for (const key of Object.keys(source)) {
    const normalized = key.toUpperCase()
    if (ENV_ALLOWLIST.has(normalized) && source[key] !== undefined) result[key] = source[key]!
  }
  return result
}

/** Kill a spawned process and, on POSIX, its process group; on Windows use taskkill /T. */
export function killProcessTree(proc: { pid: number; kill: (signal?: any) => void }, signal: NodeJS.Signals = "SIGTERM") {
  if (process.platform === "win32") {
    const killer = Bun.spawnSync({ cmd: ["taskkill", "/PID", String(proc.pid), "/T", "/F"], stdout: "ignore", stderr: "ignore" })
    if (killer.exitCode !== 0) { try { proc.kill(signal) } catch {} }
    return
  }
  try { process.kill(-proc.pid, signal) } catch { try { proc.kill(signal) } catch {} }
}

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
    detached: process.platform !== "win32",
  })
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    killProcessTree(proc, "SIGTERM")
    setTimeout(() => killProcessTree(proc, "SIGKILL"), 1_500).unref?.()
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
