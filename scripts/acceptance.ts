#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const results: Array<{ name: string; command: string; startedAt: string; ok: boolean; durationMs: number; detail: string }> = []
function run(name: string, cmd: string[], cwd = root, env = process.env) {
  const started = performance.now()
  try {
    const result = Bun.spawnSync({ cmd, cwd, env, stdout: "pipe", stderr: "pipe" })
    const durationMs = Math.round(performance.now() - started)
    const detail = result.exitCode === 0 ? "pass" : (result.stderr.toString() || result.stdout.toString()).slice(-1200)
    results.push({ name, command: cmd.join(" "), startedAt: new Date(started).toISOString(), ok: result.exitCode === 0, durationMs, detail })
    console.log(`${result.exitCode === 0 ? "PASS" : "FAIL"} ${name} (${durationMs} ms)`)
  } catch (error) {
    const durationMs = Math.round(performance.now() - started)
    results.push({ name, command: cmd.join(" "), startedAt: new Date(started).toISOString(), ok: false, durationMs, detail: error instanceof Error ? error.message : String(error) })
    console.log(`FAIL ${name} (${durationMs} ms)`)
  }
}

run("static checks", ["bun", "run", "check"])
run("OCX unit suite", ["bun", "test", "--timeout", "30000", "--cwd", "upstream/packages/ocx"])
run("core egress hooks", ["bun", "test", "--cwd", "upstream/packages/core", "test/ocx-egress.test.ts"])
run("fuzz and abuse cases", ["bun", "test", "--cwd", "upstream/packages/ocx", "src/fuzz.test.ts", "src/security/redact.test.ts"])
run("remote auth and contract", ["bun", "test", "--cwd", "upstream/packages/cli", "test/remote-auth.test.ts", "test/remote-contract.test.ts"])
run("CLI contract and TUI", ["bun", "test", "--cwd", "upstream/packages/cli", "test/ocx-contract.test.ts", "test/ocx-tui.test.ts"])
run("prompt completion", ["bun", "test", "--cwd", "upstream/packages/tui", "test/ocx-complete.test.tsx", "test/ocx-complete-next.test.tsx", "test/ocx-complete-next-word.test.tsx"])
run("index benchmark", ["bun", "run", "bench", "--runs=1", "--files=1000"])
run("context baseline", ["bun", "run", "context:bench"])

const android = path.join(root, "remote/android")
const gradle = Bun.which(process.platform === "win32" ? "gradle.bat" : "gradle") ?? Bun.which("gradle")
const runAndroidAcceptance = process.env.OCX_ACCEPTANCE_ANDROID === "1" && Boolean(gradle)
if (runAndroidAcceptance) run("Android unit suite", [gradle!, "-p", android, ":app:testDebugUnitTest", "--no-daemon", "--no-build-cache"])
else {
  results.push({ name: "Android unit suite", ok: true, durationMs: 0, detail: "skipped: set OCX_ACCEPTANCE_ANDROID=1 with gradle on PATH; Android CI job owns this suite" })
  console.log("SKIP Android unit suite (dedicated Android CI job owns this suite)")
}

function gitValue(args: string[], cwd: string) {
  const result = Bun.spawnSync({ cmd: ["git", ...args], cwd, stdout: "pipe", stderr: "ignore" })
  return result.exitCode === 0 ? result.stdout.toString().trim() : null
}
const dirty = (gitValue(["status", "--porcelain"], root) ?? "").length > 0
const identity = {
  head: gitValue(["rev-parse", "HEAD"], root),
  branch: gitValue(["branch", "--show-current"], root),
  dirty,
  upstream: gitValue(["rev-parse", "HEAD"], path.join(root, "upstream")),
  ocxVersion: (JSON.parse(fs.readFileSync(path.join(root, "overlay/packages/ocx/package.json"), "utf8")) as { version?: string }).version ?? null,
}
const report = { format: "ocx-acceptance", version: 2, generatedAt: new Date().toISOString(), platform: process.platform, arch: process.arch, identity, ok: results.every((item) => item.ok), results }
fs.mkdirSync(path.join(root, "artifacts"), { recursive: true })
fs.writeFileSync(path.join(root, "artifacts/acceptance.json"), JSON.stringify(report, null, 2) + "\n")
if (!report.ok) process.exit(1)
console.log("acceptance passed")
