import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, test } from "bun:test"
import type { CheckResult } from "./runner.js"
import { captureTreeIdentity, staleEvidence, summarizeVerification, verificationEvidence, type TreeIdentity } from "./verification.js"

const tree = (digest: string): TreeIdentity => ({ commit: "abc", statusDigest: "s", diffDigest: "d", digest })
const result = (status: CheckResult["status"], overrides: Partial<CheckResult> = {}): CheckResult => ({
  name: "test", kind: "test", command: "bun", args: ["test"], source: "fixture", status,
  exitCode: status === "passed" ? 0 : 1, durationMs: 1, timedOut: false, truncated: false, stdout: "", stderr: "", ...overrides,
})

describe("verification states", () => {
  test("keeps failed, skipped, blocked, stale and not-verified distinct", () => {
    const current = tree("tree-a")
    const states = [
      verificationEvidence(result("passed"), { currentTree: current, recordedTree: current }).state,
      verificationEvidence(result("failed"), { currentTree: current, recordedTree: current }).state,
      verificationEvidence(result("skipped"), { currentTree: current, recordedTree: current }).state,
      verificationEvidence(result("failed", { timedOut: true }), { currentTree: current, recordedTree: current }).state,
      verificationEvidence(result("passed"), { currentTree: current, recordedTree: tree("tree-b") }).state,
      verificationEvidence(result("not-verified"), { currentTree: current, recordedTree: current }).state,
    ]
    expect(states).toEqual(["VERIFIED", "FAILED", "SKIPPED", "BLOCKED", "STALE", "NOT_VERIFIED"])
  })

  test("partial success is not a pass and stale evidence is rejected", () => {
    const current = tree("tree-a")
    const verified = verificationEvidence(result("passed"), { currentTree: current, recordedTree: current })
    const failed = verificationEvidence(result("failed"), { currentTree: current, recordedTree: current })
    expect(summarizeVerification([verified, failed]).ok).toBe(false)
    expect(summarizeVerification([verified, failed]).state).toBe("FAILED")
    expect(summarizeVerification([verificationEvidence(result("skipped"), { currentTree: current, recordedTree: current })]).ok).toBe(false)
    expect(summarizeVerification([verified]).ok).toBe(true)
    const later = tree("tree-c")
    expect(staleEvidence([verified], later)).toHaveLength(1)
  })

  test("captures a stable tree identity and detects untracked content changes", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-tree-"))
    const run = (args: string[]) => Bun.spawnSync({ cmd: ["git", "-C", root, ...args], stdout: "pipe", stderr: "pipe" })
    run(["init"])
    run(["-c", "user.email=test@example.invalid", "-c", "user.name=test", "commit", "--allow-empty", "-m", "base"])
    fs.writeFileSync(path.join(root, "tracked.txt"), "one")
    const first = await captureTreeIdentity(root)
    const second = await captureTreeIdentity(root)
    expect(first.digest).toBe(second.digest)
    expect(first.commit.length).toBeGreaterThan(0)
    fs.writeFileSync(path.join(root, "untracked.txt"), "one")
    const withUntracked = await captureTreeIdentity(root)
    expect(withUntracked.digest).not.toBe(first.digest)
    fs.writeFileSync(path.join(root, "untracked.txt"), "two")
    const changed = await captureTreeIdentity(root)
    expect(changed.digest).not.toBe(withUntracked.digest)
    fs.writeFileSync(path.join(root, "large-untracked.bin"), Buffer.alloc(3 * 1024 * 1024, 1))
    const large = await captureTreeIdentity(root)
    fs.writeFileSync(path.join(root, "large-untracked.bin"), Buffer.alloc(3 * 1024 * 1024, 2))
    expect((await captureTreeIdentity(root)).digest).not.toBe(large.digest)
    await expect(captureTreeIdentity(root, { maxUntrackedBytes: 1024 })).rejects.toThrow(/verification limit/)
    fs.rmSync(root, { recursive: true, force: true })
  }, 20_000)
})
