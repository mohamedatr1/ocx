export type ReviewFinding = {
  readonly severity: "high" | "medium" | "low"
  readonly file: string
  readonly line: number
  readonly rule: string
  readonly message: string
}

const RULES: readonly { rule: string; severity: ReviewFinding["severity"]; pattern: RegExp; message: string }[] = [
  { rule: "debugger", severity: "high", pattern: /\bdebugger\b/, message: "debugger statement left in changed code" },
  { rule: "todo", severity: "low", pattern: /\b(?:TODO|FIXME|XXX)\b/, message: "unresolved marker in changed code" },
  { rule: "console", severity: "low", pattern: /\bconsole\.(?:log|debug)\s*\(/, message: "debug logging in changed code" },
  { rule: "dangerous-eval", severity: "high", pattern: /\beval\s*\(/, message: "dynamic eval in changed code" },
  { rule: "shell-exec", severity: "medium", pattern: /\b(?:exec|execSync|spawnSync)\s*\(/, message: "shell/process execution requires review" },
  { rule: "empty-catch", severity: "medium", pattern: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/, message: "empty catch hides failures" },
]

/** Deterministic review aid over a unified diff. It is not a substitute for an independent human review. */
export function reviewDiff(diff: string): ReviewFinding[] {
  const findings: ReviewFinding[] = []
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
      for (const rule of RULES) if (rule.pattern.test(text)) findings.push({ severity: rule.severity, file, line, rule: rule.rule, message: rule.message })
    } else if (!raw.startsWith("-")) line++
  }
  return findings
}
