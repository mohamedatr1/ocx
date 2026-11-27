import fs from "node:fs"
import { run, safeEnvironment, which } from "../util/process.js"
import type { Check } from "./detect.js"

export type CheckStatus = "passed" | "failed" | "skipped" | "not-applicable" | "not-verified"

export type CheckResult = {
  readonly name: string
  readonly kind: Check["kind"]
  readonly command: string
  readonly args: readonly string[]
  readonly source: string
  readonly status: CheckStatus
  readonly exitCode: number | null
  readonly durationMs: number
  readonly timedOut: boolean
  readonly truncated: boolean
  readonly stdout: string
  readonly stderr: string
  readonly reason?: string
}

export type RunChecksOptions = {
  readonly cwd: string
  readonly timeoutMs: number
  readonly maxOutputBytes?: number
}

export function displayCommand(command: string, args: readonly string[]) {
  const quote = (value: string) => (/^[A-Za-z0-9_./:=+@-]+$/.test(value) ? value : JSON.stringify(value))
  return [command, ...args].map(quote).join(" ")
}

export function executableAvailable(command: string) {
  if (command.includes("/") || command.includes("\\")) {
    try {
      fs.accessSync(command, fs.constants.X_OK)
      return true
    } catch {
      return false
    }
  }
  return Boolean(which(command))
}

export async function runCheck(check: Check, options: RunChecksOptions): Promise<CheckResult> {
  if (!executableAvailable(check.command)) {
    return {
      ...base(check),
      status: "skipped",
      exitCode: null,
      durationMs: 0,
      timedOut: false,
      truncated: false,
      stdout: "",
      stderr: "",
      reason: `executable not found: ${check.command}`,
    }
  }
  const result = await run(check.command, check.args, {
    cwd: options.cwd,
    timeoutMs: options.timeoutMs,
    maxOutputBytes: options.maxOutputBytes ?? 1_000_000,
    env: safeEnvironment(),
  })
  return {
    ...base(check),
    status: result.timedOut ? "failed" : result.code === 0 ? "passed" : "failed",
    exitCode: result.code,
    durationMs: result.durationMs,
    timedOut: result.timedOut,
    truncated: result.truncated,
    stdout: tail(result.stdout, 12_000),
    stderr: tail(result.stderr, 12_000),
    reason: result.timedOut ? `timed out after ${options.timeoutMs}ms` : undefined,
  }
}

export async function runChecks(checks: readonly Check[], options: RunChecksOptions): Promise<CheckResult[]> {
  const results: CheckResult[] = []
  for (const check of checks) {
    results.push(await runCheck(check, options))
  }
  return results
}

export type FixResult = {
  readonly check: string
  readonly status: "passed" | "failed" | "skipped"
  readonly diff: string
  readonly result: CheckResult
}

export async function runFixes(checks: readonly Check[], options: RunChecksOptions, maxRetries = 1): Promise<FixResult[]> {
  const results: FixResult[] = []
  for (const check of checks) {
    if (!check.fix) continue
    const before = diff(options.cwd)
    const fixCheck: Check = { ...check, name: `${check.name} (fix)`, command: check.fix.command, args: check.fix.args, fix: undefined }
    for (let attempt = 0; attempt < Math.max(1, maxRetries); attempt++) {
      const result = await runCheck(fixCheck, options)
      const after = diff(options.cwd)
      results.push({ check: check.name, status: result.status === "passed" ? "passed" : "failed", diff: after === before ? "" : after, result })
      if (result.status === "passed") break
    }
  }
  return results
}

function base(check: Check) {
  return {
    name: check.name,
    kind: check.kind,
    command: check.command,
    args: check.args,
    source: check.source,
  }
}

function diff(cwd: string) {
  const result = spawnDiff(cwd)
  return result
}

function spawnDiff(cwd: string) {
  const child = Bun.spawnSync({
    cmd: ["git", "-C", cwd, "diff", "--no-color", "--"],
    stdout: "pipe",
    stderr: "ignore",
    timeout: 15_000,
    env: safeEnvironment(),
  })
  if (child.exitCode !== 0) return ""
  return new TextDecoder().decode(child.stdout).slice(0, 40_000)
}

function tail(value: string, max: number) {
  return value.length > max ? value.slice(value.length - max) : value
}
