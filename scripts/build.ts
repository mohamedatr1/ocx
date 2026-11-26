#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const upstream = path.join(root, "upstream")
const lock = JSON.parse(fs.readFileSync(path.join(root, "upstream.lock"), "utf8")) as {
  upstream: { commit: string }
}
const args = process.argv.slice(2)
const targetArg = args.find((arg) => arg.startsWith("--target="))?.slice("--target=".length)
const all = args.includes("--all")
const packageRelease = args.includes("--package")
const host = `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`
const targets = all ? ["win32-x64", "win32-arm64", "darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64"] : [targetArg ?? host.replace("windows", "win32")]

const run = (command: string[], cwd = upstream, env: Record<string, string | undefined> = process.env) => {
  const result = Bun.spawnSync({ cmd: command, cwd, env, stdout: "inherit", stderr: "inherit" })
  if (result.exitCode !== 0) throw new Error(`${command.join(" ")} failed with exit ${result.exitCode}`)
}

const commit = Bun.spawnSync({ cmd: ["git", "rev-parse", "--short", "HEAD"], cwd: root, stdout: "pipe" }).stdout.toString().trim()
const buildCommit = process.env.OCX_BUILD_COMMIT ?? commit

run(["git", "reset", "--hard", lock.upstream.commit])
run(["git", "clean", "-fd"])
run(["bun", "run", path.join(root, "scripts/apply.ts")])
run(["bun", "install", "--frozen-lockfile", "--os=*", "--cpu=*", "--libc=*"])

const artifacts = path.join(root, "artifacts")
fs.mkdirSync(artifacts, { recursive: true })
const builtDirectories: string[] = []

for (const target of targets) {
  const buildTarget = target.replace(/^win32-/, "windows-")
  const outdirName = target === host.replace("windows", "win32") ? "dist-ocx" : `dist-ocx-${target}`
  const outdir = path.join(upstream, "packages/cli", outdirName)
  const command = [
    "bun",
    "run",
    "--cwd",
    path.join(upstream, "packages/cli"),
    "build",
    "--ocx",
    "--skip-web-ui",
    "--skip-install",
    `--outdir=${outdirName}`,
  ]
  if (target === host.replace("windows", "win32")) command.push("--single")
  run(command, upstream, {
    ...process.env,
    OPENCODE_TARGET: buildTarget,
    OCX_BUILD_COMMIT: buildCommit,
  })
  const binaryName = target.startsWith("win32") ? "ocx.exe" : "ocx"
  const built = fs
    .readdirSync(outdir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .find((name) => fs.existsSync(path.join(outdir, name, "bin", binaryName)))
  if (!built) throw new Error(`no OCX binary was produced for ${target}`)
  fs.cpSync(path.join(outdir, built), path.join(artifacts, built), { recursive: true, force: true })
  builtDirectories.push(path.join(artifacts, built))
  console.log(`built ${target} -> ${path.join(artifacts, built)}`)
}

if (packageRelease) {
  const dist = path.join(upstream, "packages/cli/dist-ocx")
  fs.rmSync(dist, { recursive: true, force: true })
  fs.mkdirSync(dist, { recursive: true })
  for (const directory of builtDirectories) fs.cpSync(directory, path.join(dist, path.basename(directory)), { recursive: true })
  run(
    ["bun", "run", "script/ocx-package.ts", "--verify"],
    upstream,
    { ...process.env, OCX_BUILD_COMMIT: buildCommit },
  )
  fs.cpSync(dist, artifacts, { recursive: true, force: true })
}

const hostTarget = host.replace("windows", "win32")
if (!targets.includes(hostTarget)) {
  console.log(`host target ${hostTarget} was not built; skipping host execution smoke`)
} else {
  const binaryName = process.platform === "win32" ? "ocx.exe" : "ocx"
  const binary = path.join(artifacts, `ocx-${host}`, "bin", binaryName)
  const version = Bun.spawnSync({ cmd: [binary, "version", "--json"], stdout: "pipe" })
  if (version.exitCode !== 0) throw new Error("built OCX binary failed its version check")
  process.stdout.write(version.stdout)
}
