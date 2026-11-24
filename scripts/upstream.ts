#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const lock = JSON.parse(fs.readFileSync(path.join(root, "upstream.lock"), "utf8")) as {
  upstream: { repository: string; commit: string; baselineRelease: string }
}
const target = path.join(root, "upstream")

if (!fs.existsSync(path.join(target, ".git"))) {
  const clone = Bun.spawnSync({
    cmd: ["git", "clone", "--depth", "1", "--branch", lock.upstream.baselineRelease, lock.upstream.repository, target],
    cwd: root,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (clone.exitCode !== 0) {
    throw new Error(
      `could not clone ${lock.upstream.repository}. For an offline checkout, clone or worktree the pinned commit at upstream/ and rerun.`,
    )
  }
}

const head = Bun.spawnSync({ cmd: ["git", "rev-parse", "HEAD"], cwd: target, stdout: "pipe" })
const commit = head.stdout.toString().trim()
if (commit !== lock.upstream.commit) {
  const fetch = Bun.spawnSync({
    cmd: ["git", "fetch", "--depth", "1", "origin", lock.upstream.commit],
    cwd: target,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (fetch.exitCode !== 0) throw new Error(`could not fetch pinned upstream commit ${lock.upstream.commit}`)
  const checkout = Bun.spawnSync({
    cmd: ["git", "checkout", "--detach", lock.upstream.commit],
    cwd: target,
    stdout: "inherit",
    stderr: "inherit",
  })
  if (checkout.exitCode !== 0) throw new Error(`could not check out pinned upstream commit ${lock.upstream.commit}`)
}

console.log(`upstream ready at ${lock.upstream.commit}`)
