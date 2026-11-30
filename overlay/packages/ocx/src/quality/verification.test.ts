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

  test("captures a stable tree identity in a git worktree", async () => {
    const first = await captureTreeIdentity(process.cwd())
    const second = await captureTreeIdentity(process.cwd())
    expect(first.digest).toBe(second.digest)
    expect(first.commit.length).toBeGreaterThan(0)
  })
})
