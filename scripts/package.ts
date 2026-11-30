#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const upstream = path.join(root, "upstream")
const artifacts = path.join(root, "artifacts")
const dist = path.join(upstream, "packages/cli/dist-ocx")
const lock = JSON.parse(fs.readFileSync(path.join(root, "upstream.lock"), "utf8")) as {
  upstream: { commit: string }
}

const run = (command: string[], cwd = upstream) => {
  const result = Bun.spawnSync({ cmd: command, cwd, env: process.env, stdout: "inherit", stderr: "inherit" })
  if (result.exitCode !== 0) throw new Error(`${command.join(" ")} failed with exit ${result.exitCode}`)
}

run(["git", "reset", "--hard", lock.upstream.commit])
run(["git", "clean", "-fd"])
run(["bun", "run", path.join(root, "scripts/apply.ts")])
run(["bun", "install", "--frozen-lockfile"])

fs.rmSync(dist, { recursive: true, force: true })
fs.mkdirSync(dist, { recursive: true })
for (const entry of fs.readdirSync(artifacts, { withFileTypes: true })) {
  if (!entry.isDirectory() || !entry.name.startsWith("ocx-")) continue
  fs.cpSync(path.join(artifacts, entry.name), path.join(dist, entry.name), { recursive: true })
}

run(["bun", "run", "script/ocx-package.ts", "--verify"])
run([
  "bun",
  "run",
  "script/ocx-verify-release.ts",
  "packages/cli/dist-ocx",
  ...(process.env.OCX_RELEASE_REQUIRE_SIGNING === "1" ? ["--release"] : []),
])
fs.cpSync(dist, artifacts, { recursive: true, force: true })
run(["bun", path.join(root, "scripts/supply-chain.ts")], root)
console.log(`packaged OCX artifacts in ${artifacts}`)
