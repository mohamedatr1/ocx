#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const upstream = path.join(root, "upstream")
const overlay = path.join(root, "overlay")
const patches = path.join(root, "patches")
const lock = JSON.parse(fs.readFileSync(path.join(root, "upstream.lock"), "utf8")) as {
  upstream: { commit: string }
}

const run = (args: string[], cwd = upstream) => {
  const result = Bun.spawnSync({ cmd: args, cwd, stdout: "inherit", stderr: "inherit" })
  if (result.exitCode !== 0) throw new Error(`${args.join(" ")} failed with exit ${result.exitCode}`)
}

run(["git", "reset", "--hard", lock.upstream.commit])
run(["git", "clean", "-fd"])
run(["bun", "run", path.join(root, "scripts/apply.ts")])
run(["bun", "install", "--frozen-lockfile"])
run(["bun", "run", "build:ocx"])

const host = `${process.platform}-${process.arch}`
const candidates = fs
  .readdirSync(path.join(upstream, "packages/cli/dist-ocx"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
const target = candidates.find((name) => name.endsWith(host.replace("win32", "windows")) || name.endsWith(host))
if (!target) throw new Error(`no built OCX artifact for ${host}`)

const artifacts = path.join(root, "artifacts")
fs.mkdirSync(artifacts, { recursive: true })
fs.cpSync(path.join(upstream, "packages/cli/dist-ocx"), artifacts, { recursive: true, force: true })
console.log(`OCX artifacts copied to ${artifacts}`)

const binary = path.join(artifacts, target, "bin", process.platform === "win32" ? "ocx.exe" : "ocx")
const version = Bun.spawnSync({ cmd: [binary, "version", "--json"], stdout: "pipe" })
if (version.exitCode !== 0) throw new Error("built OCX binary failed its version check")
process.stdout.write(version.stdout)
