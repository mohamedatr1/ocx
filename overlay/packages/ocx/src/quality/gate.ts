import { reviewDiff, type ReviewFinding } from "./review.js"

export type GateFinding = ReviewFinding & { readonly blocking: boolean }
export type GateResult = { readonly ok: boolean; readonly findings: GateFinding[]; readonly notes: string[] }

const HIGH_RULES = new Set(["debugger", "dangerous-eval", "not-implemented", "fake-success"])
const NOT_IMPLEMENTED = /throw new Error\(\s*["'`](?:not implemented|todo|unimplemented)/i
const FAKE_SUCCESS = /\b(?:fake|stub|dummy)[A-Za-z]*\b.*\bok\s*:\s*true\b|\breturn\s+true\b.*\b(?:fake|stub|dummy)\b/i

/**
 * Implementation quality gate over added diff lines. High-confidence placeholder
 * or fake-success markers block; advisory findings are retained for review.
 */
export function gateDiff(diff: string): GateResult {
  const findings: GateFinding[] = reviewDiff(diff).map((finding) => ({
    ...finding,
    blocking: HIGH_RULES.has(finding.rule),
  }))
  let file = "(unknown)"
  let line = 0
  for (const raw of diff.split(/\r?\n/)) {
    if (raw.startsWith("+++ b/")) file = raw.slice(6)
    else if (raw.startsWith("@@")) {
      const match = /\+(\d+)/.exec(raw)
      line = match ? Number(match[1]) - 1 : 0
    } else if (raw.startsWith("+") && !raw.startsWith("+++")) {
      line++
      const text = raw.slice(1)
      if (NOT_IMPLEMENTED.test(text)) findings.push({ severity: "high", file, line, rule: "not-implemented", message: "placeholder implementation remains in changed code", blocking: true })
      if (FAKE_SUCCESS.test(text)) findings.push({ severity: "high", file, line, rule: "fake-success", message: "fake/stub success value in changed code", blocking: true })
    } else if (!raw.startsWith("-")) line++
  }
  const blocking = findings.filter((finding) => finding.blocking)
  return {
    ok: blocking.length === 0,
    findings,
    notes: [
      `${findings.length} review finding(s); ${blocking.length} blocking`,
      "Gate is a deterministic aid; it does not replace tests or human review.",
    ],
  }
}
