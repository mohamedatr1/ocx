import { expect, test } from "bun:test"
import { extractMemoryProposals } from "./learning.js"

test("success extraction is review-only and evidence-backed", () => {
  const proposals = extractMemoryProposals({
    outcome: "success",
    task: "fix parser",
    files: ["src/parser.ts"],
    commands: [{ command: "bun test", exitCode: 0 }],
    evidence: "test output recorded",
  })
  expect(proposals).toHaveLength(1)
  expect(proposals[0]?.source).toBe("learning:success")
  expect(proposals[0]?.confidence).toBe(0.8)
  expect(proposals[0]?.evidence).toBe("test output recorded")
})

test("failure extraction never claims a verified resolution", () => {
  const proposals = extractMemoryProposals({
    outcome: "failure",
    task: "fix parser",
    commands: [{ command: "bun test", exitCode: 1 }],
  })
  expect(proposals[0]?.source).toBe("learning:failure")
  expect(proposals[0]?.content).toContain("Do not treat this as a verified resolution")
  expect(proposals[0]?.confidence).toBe(0.4)
})
