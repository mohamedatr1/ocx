#!/usr/bin/env bun
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

type Sample = { name: string; ms: number; code: number }
const root = path.resolve(import.meta.dirname, "..")
const runs = Number(process.argv.find((arg) => arg.startsWith("--runs="))?.slice(7) ?? 5)
const files = Number(process.argv.find((arg) => arg.startsWith("--files="))?.slice(8) ?? 200)
const unsupported = Number(process.argv.find((arg) => arg.startsWith("--unsupported="))?.slice(14) ?? 0)
const target = `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`
const binary =
  process.env.OCX_BIN ??
  path.join(root, `artifacts/ocx-${target}/bin/ocx${process.platform === "win32" ? ".exe" : ""}`)
if (!fs.existsSync(binary)) throw new Error(`OCX binary not found: ${binary}`)

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-bench-"))
const benchEnv = { ...process.env, OCX_HOME: path.join(fixture, "home") }
const results: Record<string, unknown> = { binary, platform: process.platform, arch: process.arch, runs, files }

function execute(args: string[], cwd = fixture) {
  const started = performance.now()
  const child = Bun.spawnSync({ cmd: [binary, ...args], cwd, stdout: "pipe", stderr: "pipe", env: benchEnv })
  return { ms: performance.now() - started, code: child.exitCode ?? 1, stdout: child.stdout.toString(), stderr: child.stderr.toString() }
}

async function sampleRssKb(pid: number) {
  const result =
    process.platform === "win32"
      ? Bun.spawnSync({ cmd: ["tasklist", "/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], stdout: "pipe", stderr: "ignore" })
      : Bun.spawnSync({ cmd: ["ps", "-o", "rss=", "-p", String(pid)], stdout: "pipe", stderr: "ignore" })
  const text = result.stdout.toString()
  if (process.platform === "win32") {
    const match = /"([0-9,]+) K"/.exec(text)
    return match ? Number(match[1]!.replaceAll(",", "")) : 0
  }
  const value = Number(text.trim())
  return Number.isFinite(value) ? value : 0
}

async function executeSampled(args: string[], cwd = fixture) {
  const started = performance.now()
  const child = Bun.spawn({ cmd: [binary, ...args], cwd, stdout: "pipe", stderr: "pipe", env: benchEnv })
  const stdoutPromise = new Response(child.stdout).text()
  const stderrPromise = new Response(child.stderr).text()
  let peakRssKb = 0
  while (true) {
    const done = await Promise.race([child.exited.then(() => true), Bun.sleep(100).then(() => false)])
    if (done) break
    peakRssKb = Math.max(peakRssKb, await sampleRssKb(child.pid))
  }
  const [stdout, stderr] = await Promise.all([stdoutPromise, stderrPromise])
  return { ms: performance.now() - started, code: (await child.exited) ?? 1, stdout, stderr, peakRssKb }
}

function stats(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b)
  const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))] ?? 0
  return { min: Math.round(sorted[0] ?? 0), p50: Math.round(at(0.5)), p95: Math.round(at(0.95)), max: Math.round(sorted.at(-1) ?? 0), mean: Math.round(sorted.reduce((sum, value) => sum + value, 0) / Math.max(1, sorted.length)) }
}

try {
  for (let index = 0; index < files; index++) {
    const next = (index + 1) % files
    fs.writeFileSync(
      path.join(fixture, `module-${index}.ts`),
      `import { value${next} } from "./module-${next}"\nexport const value${index} = ${index}\nexport function fn${index}(input: number) { return input + value${next} }\n`,
    )
  }
  for (let index = 0; index < unsupported; index++) {
    fs.writeFileSync(path.join(fixture, `unsupported-${index}.zzz`), `unsupported payload ${index}
`)
  }
  Bun.spawnSync({ cmd: ["git", "init", "-q"], cwd: fixture })
  Bun.spawnSync({ cmd: ["git", "add", "-A"], cwd: fixture })
  Bun.spawnSync({
    cmd: ["git", "-c", "user.email=bench@example.com", "-c", "user.name=OCX Bench", "commit", "-qm", "fixture"],
    cwd: fixture,
  })

  const startup: Sample[] = []
  for (const [name, args] of [["version", ["version", "--json"]], ["doctor", ["doctor", "--json"]], ["index-status", ["index", "status", "--json"]]] as const) {
    for (let run = 0; run < runs; run++) {
      const result = execute(args)
      startup.push({ name, ms: result.ms, code: result.code })
    }
  }
  const indexBuild = await executeSampled(["index", "build", "--json"])
  fs.appendFileSync(path.join(fixture, "module-0.ts"), "\nexport const changed = true\n")
  const indexUpdate = await executeSampled(["index", "update", "--json"])
  const concurrencyStarted = performance.now()
  const concurrent = await Promise.all(Array.from({ length: 4 }, () => Promise.resolve().then(() => execute(["version", "--json"]))))
  const concurrencyMs = performance.now() - concurrencyStarted

  const byName = Object.fromEntries([...new Set(startup.map((sample) => sample.name))].map((name) => [name, stats(startup.filter((sample) => sample.name === name).map((sample) => sample.ms))]))
  results.startup = byName
  const readStats = (text: string) => {
    try { return JSON.parse(text) as Record<string, unknown> } catch { return undefined }
  }
  const buildStats = readStats(indexBuild.stdout)
  const updateStats = readStats(indexUpdate.stdout)
  results.index = {
    buildMs: Math.round(indexBuild.ms),
    buildCode: indexBuild.code,
    updateMs: Math.round(indexUpdate.ms),
    updateCode: indexUpdate.code,
    peakRssKb: Math.max(indexBuild.peakRssKb, indexUpdate.peakRssKb),
    buildPhasesMs: buildStats?.phasesMs,
    updatePhasesMs: updateStats?.phasesMs,
  }
  results.concurrency = { commands: 4, wallMs: Math.round(concurrencyMs), maxCode: Math.max(...concurrent.map((item) => item.code)) }
  results.unsupportedFiles = unsupported
  results.note = "peakRssKb is sampled while the index command runs; startup RSS is not sampled."
  const output = path.join(root, ".cache/ocx-bench.json")
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, JSON.stringify(results, null, 2) + "\n")
  console.log(JSON.stringify(results, null, 2))
} finally {
  execute(["index", "clean"])
  fs.rmSync(fixture, { recursive: true, force: true })
}
