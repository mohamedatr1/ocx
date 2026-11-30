import type { CheckResult, CheckStatus } from "./runner.js"
import { redact } from "../security/redact.js"
import type { TreeIdentity, VerificationEvidence, VerificationSummary } from "./verification.js"
import type { GateResult } from "./gate.js"

export type SecuritySummary = {
  readonly secrets: { findings: number; scanned: number; skipped: number; allowlisted?: number }
  readonly dependencies: { findings: number; checked: number; online: boolean; note?: string }
}

export type VerifyReport = {
  readonly format: "ocx-verify-report"
  readonly version: 1
  readonly generatedAt: string
  readonly root: string
  readonly mode: "all" | "changed" | "staged" | "impact"
  readonly changedFiles: string[]
  readonly checks: CheckResult[]
  readonly security?: SecuritySummary
  readonly summary: Record<CheckStatus | "total", number>
  readonly verification?: {
    readonly tree: TreeIdentity
    readonly evidence: VerificationEvidence[]
    readonly summary: VerificationSummary
  }
  readonly gate?: GateResult
  readonly ok: boolean
  readonly notes: string[]
}

export function summarize(checks: readonly CheckResult[], security?: SecuritySummary): VerifyReport["summary"] {
  const summary: Record<CheckStatus | "total", number> = {
    passed: 0,
    failed: 0,
    skipped: 0,
    "not-applicable": 0,
    "not-verified": 0,
    total: checks.length,
  }
  for (const check of checks) summary[check.status]++
  if (security) {
    if (security.secrets.findings > 0) summary.failed++
    if (security.dependencies.findings > 0) summary.failed++
  }
  return summary
}

export function verificationOk(summary: VerifyReport["summary"], security?: SecuritySummary) {
  const executed = summary.passed + summary.failed - (security ? Number(security.secrets.findings > 0) + Number(security.dependencies.findings > 0) : 0)
  const ok = summary.failed === 0 && executed > 0 && summary["not-verified"] === 0
  const exitCode = ok ? 0 : summary.failed > 0 ? 1 : executed === 0 ? 3 : 1
  return { ok, exitCode, executed }
}

export function reportMarkdown(report: VerifyReport) {
  const lines: string[] = []
  lines.push("# OCX verification report", "")
  lines.push(`- Generated: ${report.generatedAt}`)
  lines.push(`- Root: \`${report.root}\``)
  lines.push(`- Mode: ${report.mode}`)
  lines.push(`- Result: ${report.ok ? "PASSED" : "FAILED"}`)
  lines.push("")
  if (report.changedFiles.length > 0) {
    lines.push("## Changed files", "")
    for (const file of report.changedFiles) lines.push(`- \`${file}\``)
    lines.push("")
  }
  lines.push("## Checks", "")
  lines.push("| Check | Kind | Status | Exit | Duration | Command |")
  lines.push("| --- | --- | --- | --- | --- | --- |")
  for (const check of report.checks) {
    lines.push(
      `| ${escapeCell(check.name)} | ${check.kind} | **${check.status}** | ${check.exitCode ?? "-"} | ${check.durationMs}ms | \`${escapeCell(
        [check.command, ...check.args].join(" "),
      )}\` |`,
    )
  }
  lines.push("")
  if (report.gate) {
    lines.push("## Implementation gate", "")
    lines.push(`- Result: **${report.gate.ok ? "PASSED" : "BLOCKED"}**`)
    for (const finding of report.gate.findings) lines.push(`- ${finding.blocking ? "BLOCK" : "advisory"} **${finding.rule}** ${finding.file}:${finding.line}: ${finding.message}`)
    lines.push("")
  }
  if (report.verification) {
    lines.push("## Verification states", "")
    lines.push("| Check | State | Commit | Tree | Required |")
    lines.push("| --- | --- | --- | --- | --- |")
    for (const item of report.verification.evidence) lines.push(`| ${escapeCell(item.name)} | **${item.state}** | ${item.commit} | ${item.treeId.slice(0, 12)} | ${item.required ? "yes" : "no"} |`)
    lines.push("")
    lines.push(`Verification result: **${report.verification.summary.state}** (ok=${report.verification.summary.ok})`)
    lines.push("")
  }
  lines.push("## Evidence", "")
  for (const check of report.checks) {
    if (check.status === "passed" && !check.stderr.trim()) continue
    lines.push(`### ${check.name} — ${check.status}`, "")
    if (check.reason) lines.push(`Reason: ${check.reason}`, "")
    if (check.stdout.trim()) {
      lines.push("stdout:", "```text", check.stdout.trim().slice(0, 6_000), "```", "")
    }
    if (check.stderr.trim()) {
      lines.push("stderr:", "```text", check.stderr.trim().slice(0, 6_000), "```", "")
    }
  }
  if (report.security) {
    lines.push("## Security", "")
    lines.push(
      `- Secrets: ${report.security.secrets.findings} finding(s), ${report.security.secrets.scanned} file(s) scanned, ${report.security.secrets.skipped} skipped (${report.security.secrets.allowlisted ?? 0} user-allowlisted)`,
    )
    lines.push(
      `- Dependencies: ${report.security.dependencies.findings} finding(s), ${report.security.dependencies.checked} package(s) checked, online=${report.security.dependencies.online}`,
    )
    if (report.security.dependencies.note) lines.push(`- Note: ${report.security.dependencies.note}`)
    lines.push("")
  }
  if (report.notes.length > 0) {
    lines.push("## Notes", "")
    for (const note of report.notes) lines.push(`- ${note}`)
    lines.push("")
  }
  return redact(lines.join("\n"))
}

function escapeCell(value: string) {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ")
}
