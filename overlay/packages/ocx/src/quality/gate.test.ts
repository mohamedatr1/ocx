import { expect, test } from "bun:test"
import { gateDiff } from "./gate.js"

test("blocks placeholder implementations and fake success", () => {
  const result = gateDiff([
    "+++ b/src/api.ts",
    "@@ -1 +1,3 @@",
    "+export function run() { throw new Error('not implemented') }",
    "+const fakeSuccess = { ok: true }",
  ].join("\n"))
  expect(result.ok).toBe(false)
  expect(result.findings.some((finding) => finding.rule === "not-implemented" && finding.blocking)).toBe(true)
  expect(result.findings.some((finding) => finding.rule === "fake-success" && finding.blocking)).toBe(true)
})

test("keeps advisory findings non-blocking and ignores removed lines", () => {
  const result = gateDiff([
    "+++ b/src/a.ts",
    "@@ -1 +1,2 @@",
    "-console.log('old')",
    "+// TODO: document this",
  ].join("\n"))
  expect(result.ok).toBe(true)
  expect(result.findings.some((finding) => finding.rule === "todo" && !finding.blocking)).toBe(true)
})
