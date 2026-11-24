#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const lock = JSON.parse(fs.readFileSync(path.join(root, "upstream.lock"), "utf8")) as {
  upstream: { repository: string; commit: string; baselineRelease: string }
}
const target = path.join(root, "upstream")
const source = process.env.OCX_UPSTREAM_SOURCE?.trim() || lock.upstream.repository
const localSource = fs.existsSync(source)

if (!fs.existsSync(path.join(target, ".git"))) {
  const clone = localSource
    ? Bun.spawnSync({
        cmd: ["git", "clone", "--no-checkout", source, target],
        cwd: root,
        stdout: "inherit",
        stderr: "inherit",
      })
    : Bun.spawnSync({
        cmd: ["git", "clone", "--depth", "1", "--branch", lock.upstream.baselineRelease, source, target],
        cwd: root,
        stdout: "inherit",
        stderr: "inherit",
      })
  if (clone.exitCode !== 0) {
    throw new Error(
      `could not clone ${source}. For an offline checkout, set OCX_UPSTREAM_SOURCE to a mirror or clone/worktree the pinned commit at upstream/ and rerun.`,
    )
  }
  if (localSource) {
    const checkout = Bun.spawnSync({
      cmd: ["git", "checkout", "--detach", lock.upstream.commit],
      cwd: target,
      stdout: "inherit",
      stderr: "inherit",
    })
    if (checkout.exitCode !== 0) throw new Error(`could not check out pinned upstream commit ${lock.upstream.commit}`)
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
