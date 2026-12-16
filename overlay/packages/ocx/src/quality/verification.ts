import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { CheckResult } from "./runner.js"

export const VERIFICATION_STATES = ["VERIFIED", "FAILED", "NOT_VERIFIED", "BLOCKED", "SKIPPED", "STALE"] as const
export type VerificationState = (typeof VERIFICATION_STATES)[number]

export type TreeIdentity = {
  readonly commit: string
  readonly statusDigest: string
  readonly diffDigest: string
  readonly digest: string
}

export type VerificationEvidence = {
  readonly id: string
  readonly name: string
  readonly state: VerificationState
  readonly required: boolean
  readonly command: string
  readonly args: readonly string[]
  readonly exitCode: number | null
  readonly durationMs: number
  readonly timedOut: boolean
  readonly reason?: string
  readonly commit: string
  readonly treeId: string
  readonly recordedTreeId?: string
  readonly timestamp: string
  readonly outputDigest: string
  readonly environment: { platform: string; arch: string; node: string }
}

export type VerificationSummary = {
  readonly ok: boolean
  readonly state: VerificationState
  readonly counts: Record<VerificationState, number>
  readonly required: number
  readonly executed: number
  readonly exitCode: number
}

/** Capture the current source tree. Untracked content changes are represented by status names plus tracked diff. */
export async function captureTreeIdentity(root: string, options: { maxUntrackedBytes?: number } = {}): Promise<TreeIdentity> {
  const git = (args: string[]) => {
    const result = Bun.spawnSync({ cmd: ["git", "-C", root, ...args], stdout: "pipe", stderr: "ignore", timeout: 15_000 })
    return result.exitCode === 0 ? new TextDecoder().decode(result.stdout) : ""
  }
  const commit = git(["rev-parse", "HEAD"]).trim() || "no-git"
  const status = git(["status", "--porcelain=v1", "-z"])
  const diff = git(["diff", "--binary", "--no-color", ...(commit === "no-git" ? [] : ["HEAD"])])
  const untracked = await digestUntracked(root, git(["ls-files", "-z", "--others", "--exclude-standard"]), options.maxUntrackedBytes)
  const statusDigest = digest(status)
  const diffDigest = digest(diff)
  return { commit, statusDigest, diffDigest, digest: digest(`OCX-TREE1\n${commit}\n${statusDigest}\n${diffDigest}\n${untracked}`) }
}

/**
 * Untracked files are not covered by `git diff`. Bind their contents (bounded)
 * so an untracked edit cannot reuse stale verification evidence.
 */
async function digestUntracked(root: string, listing: string, maxBytes = 64 * 1024 * 1024) {
  const hash = crypto.createHash("sha256")
  const base = path.resolve(root)
  let files = 0
  let bytes = 0
  for (const relative of listing.split("\0").filter(Boolean).sort().slice(0, 5_000)) {
    const absolute = path.resolve(base, relative)
    if (absolute !== base && !absolute.startsWith(base + path.sep)) continue
    let stat: fs.Stats
    try {
      stat = fs.lstatSync(absolute)
    } catch {
      continue
    }
    if (!stat.isFile() || stat.isSymbolicLink()) {
      hash.update(`skip:${relative}:${stat.mode}\n`)
      continue
    }
    if (bytes + stat.size > maxBytes) {
      throw new Error(`untracked content exceeds the ${maxBytes}-byte verification limit; commit or ignore large untracked files`)
    }
    bytes += stat.size
    files++
    hash.update(relative).update("\0")
    // Hash contents in bounded chunks: a same-size edit must still invalidate evidence.
    for await (const chunk of fs.createReadStream(absolute)) hash.update(chunk as Buffer)
  }
  hash.update(`files:${files}:bytes:${bytes}`)
  return hash.digest("hex")
}

export function verificationEvidence(
  result: CheckResult,
  context: { readonly currentTree: TreeIdentity; readonly recordedTree?: TreeIdentity; readonly timestamp?: string; readonly required?: boolean },
): VerificationEvidence {
  const required = context.required ?? true
  let state: VerificationState
  let reason = result.reason
  if (result.timedOut) {
    state = "BLOCKED"
    reason = reason ?? "timed out"
  } else if (result.status === "failed") {
    state = "FAILED"
  } else if (result.status === "skipped") {
    state = "SKIPPED"
  } else if (result.status === "not-applicable") {
    state = "SKIPPED"
  } else if (result.status === "not-verified") {
    state = "NOT_VERIFIED"
  } else if (!context.recordedTree) {
    state = "NOT_VERIFIED"
    reason = "no source tree was recorded for this check"
  } else if (context.recordedTree.digest !== context.currentTree.digest) {
    state = "STALE"
    reason = "source tree changed while checks were running or after evidence was recorded"
  } else {
    state = "VERIFIED"
  }
  return {
    id: `vr_${digest(`${result.name}\n${result.command}\n${result.args.join("\0")}`).slice(0, 16)}`,
    name: result.name,
    state,
    required,
    command: result.command,
    args: result.args,
    exitCode: result.exitCode,
    durationMs: result.durationMs,
    timedOut: result.timedOut,
    reason,
    commit: context.currentTree.commit,
    treeId: context.currentTree.digest,
    recordedTreeId: context.recordedTree?.digest,
    timestamp: context.timestamp ?? new Date().toISOString(),
    outputDigest: digest(result.stdout + "\n" + result.stderr),
    environment: { platform: process.platform, arch: process.arch, node: process.version },
  }
}

/** Required evidence must all be VERIFIED; skipped/blocked/stale are never success. */
export function summarizeVerification(evidence: readonly VerificationEvidence[]): VerificationSummary {
  const counts = Object.fromEntries(VERIFICATION_STATES.map((state) => [state, 0])) as Record<VerificationState, number>
  for (const item of evidence) counts[item.state]++
  const required = evidence.filter((item) => item.required)
  const ok = required.length > 0 && required.every((item) => item.state === "VERIFIED")
  const state: VerificationState = ok
    ? "VERIFIED"
    : counts.FAILED > 0
      ? "FAILED"
      : counts.STALE > 0
        ? "STALE"
        : counts.BLOCKED > 0
          ? "BLOCKED"
          : "NOT_VERIFIED"
  const exitCode = ok ? 0 : state === "FAILED" ? 1 : state === "STALE" ? 4 : state === "BLOCKED" ? 5 : 3
  return { ok, state, counts, required: required.length, executed: required.length, exitCode }
}

/** Re-evaluate persisted evidence against the current tree. */
export function staleEvidence(evidence: readonly VerificationEvidence[], currentTree: TreeIdentity) {
  return evidence.filter((item) => item.state === "VERIFIED" && item.treeId !== currentTree.digest)
}

function digest(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex")
}
