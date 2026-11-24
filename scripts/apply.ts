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

if (!fs.existsSync(path.join(upstream, ".git"))) {
  throw new Error("upstream/ is missing; run `bun run upstream` first")
}

const head = Bun.spawnSync({ cmd: ["git", "rev-parse", "HEAD"], cwd: upstream, stdout: "pipe" })
if (head.stdout.toString().trim() !== lock.upstream.commit) {
  throw new Error(`upstream/ must be at ${lock.upstream.commit}; run \`bun run upstream\` and reset the checkout`)
}

const status = Bun.spawnSync({ cmd: ["git", "status", "--porcelain"], cwd: upstream, stdout: "pipe" })
if (status.stdout.toString().trim()) {
  throw new Error("upstream/ has local changes; reset it before applying the OCX overlay")
}

fs.cpSync(overlay, upstream, { recursive: true, force: true })

for (const file of fs.readdirSync(patches).filter((name) => name.endsWith(".patch")).sort()) {
  const check = Bun.spawnSync({
    cmd: ["git", "apply", "--check", path.join(patches, file)],
    cwd: upstream,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (check.exitCode !== 0) throw new Error(`patch does not apply: ${file}`)
  const apply = Bun.spawnSync({
    cmd: ["git", "apply", path.join(patches, file)],
    cwd: upstream,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (apply.exitCode !== 0) throw new Error(`could not apply patch: ${file}`)
  console.log(`applied ${file}`)
}

for (const file of ["script/ocx-dev.ts", "script/ocx-package.ts", "script/ocx-verify-release.ts", "packaging/install.sh", "packaging/uninstall.sh"]) {
  const target = path.join(upstream, file)
  if (fs.existsSync(target)) fs.chmodSync(target, 0o755)
}

fs.writeFileSync(
  path.join(upstream, ".ocx-overlay.json"),
  JSON.stringify({ upstream: lock.upstream.commit, appliedAt: new Date().toISOString() }, null, 2) + "\n",
)
console.log("OCX overlay applied")
