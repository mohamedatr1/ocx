import { expect, test } from "bun:test"
import { reviewDiff } from "./review.js"

test("reviews only added diff lines and reports actionable rules", () => {
  const diff = [
    "--- a/src/a.ts",
    "+++ b/src/a.ts",
    "@@ -1,2 +1,3 @@",
    " export const ok = 1",
    "+debugger",
    "+try { run() } catch {}",
    "-console.log('old')",
  ].join("\n")
  const findings = reviewDiff(diff)
  expect(findings.some((item) => item.rule === "debugger" && item.line === 2)).toBe(true)
  expect(findings.some((item) => item.rule === "empty-catch")).toBe(true)
  expect(findings.some((item) => item.rule === "console")).toBe(false)
})
