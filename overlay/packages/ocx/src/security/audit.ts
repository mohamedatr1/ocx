import path from "node:path"
import { loadConfig } from "../config.js"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { isInside } from "../util/fs.js"
import { trackedFiles, topLevel } from "../util/git.js"
import { inspectServer } from "./server.js"
import { inspectSandbox } from "./sandbox.js"
import { MAX_SCAN_FILES, scanFiles, type SecretFinding } from "./secrets.js"
import { repoSecretAllowlist } from "./allowlist.js"
import { scanDependencies, type DependencyFinding } from "./deps.js"
import { effectivePolicy, profileEnabled } from "./profile.js"

export type Severity = "critical" | "high" | "medium" | "low" | "info"

export type SecurityFinding = {
  readonly severity: Severity
  readonly id: string
  readonly category: "secret" | "dependency" | "server" | "sandbox" | "policy" | "config"
  readonly message: string
  readonly file?: string
  readonly line?: number
  readonly fingerprint?: string
  readonly evidence?: string
}

export type AuditReport = {
  readonly format: "ocx-security-audit"
  readonly version: 1
  readonly generatedAt: string
  readonly root: string
  readonly findings: SecurityFinding[]
  readonly secrets: { scanned: number; skipped: number; allowlisted: number; findings: number }
  readonly dependencies: { lockfile: string | null; checked: number; findings: number; online: boolean; notes: string[] }
  readonly server: Awaited<ReturnType<typeof inspectServer>>
  readonly sandbox: Awaited<ReturnType<typeof inspectSandbox>>
  readonly policy: { enabled: boolean; documents: number }
  readonly summary: Record<Severity, number>
  readonly ok: boolean
}

export async function runAudit(options: { root: string; paths: OcxPaths; online?: boolean; live?: boolean }): Promise<AuditReport> {
  const root = path.resolve(options.root)
  const config = await loadConfig(options.paths)
  const findings: SecurityFinding[] = []

  const gitRoot = await topLevel(root)
  const scanRoot = gitRoot ?? root
  let files = gitRoot ? await trackedFiles(gitRoot) : await collectFiles(root)
  const ownRoots = [options.paths.data, options.paths.config, options.paths.state, options.paths.cache, options.paths.tmp].map((directory) => path.resolve(directory))
  files = files.filter((file) => !ownRoots.some((directory) => isInside(directory, path.resolve(scanRoot, file))))
  const limited = files.slice(0, MAX_SCAN_FILES)
  if (files.length > limited.length) {
    findings.push({
      severity: "low",
      id: "scan-truncated",
      category: "config",
      message: `secret scan examined the first ${limited.length} of ${files.length} tracked files`,
    })
  }
  const ignoredAllowlist = repoSecretAllowlist(scanRoot)
  if (ignoredAllowlist) {
    findings.push({
      severity: "low",
      id: "secret-allowlist-ignored",
      category: "config",
      message: `${ignoredAllowlist} is repository-controlled and was ignored; put trusted exceptions in OCX_SECRET_ALLOWLIST or the OCX config directory`,
    })
  }
  const secrets = scanFiles(scanRoot, limited, { displayPrefix: "" })
  for (const finding of secrets.findings) findings.push(secretFinding(finding))

  const dependencies = await scanDependencies(scanRoot, { online: options.online ?? config.config.security.osvOnline })
  for (const finding of dependencies.findings) findings.push(dependencyFinding(finding))

  const server = await inspectServer({ live: options.live })
  for (const finding of server.findings) {
    findings.push({ severity: finding.severity, id: finding.id, category: "server", message: finding.message })
  }

  const sandbox = await inspectSandbox({ verify: false })
  if (sandbox.status === "misconfigured") {
    findings.push({ severity: "low", id: "sandbox-misconfigured", category: "sandbox", message: sandbox.detail })
  }

  const policy = await effectivePolicy(process.cwd())
  const enabled = profileEnabled(policy)
  if (!enabled) {
    findings.push({
      severity: "info",
      id: "policy-profile-off",
      category: "policy",
      message: 'the conservative OCX security profile is not installed; run "ocx security profile install" to review and enable it',
    })
  }

  const summary = summarize(findings)
  return {
    format: "ocx-security-audit",
    version: 1,
    generatedAt: new Date().toISOString(),
    root,
    findings,
    secrets: { scanned: secrets.scanned, skipped: secrets.skipped, allowlisted: secrets.allowlisted, findings: secrets.findings.length },
    dependencies: {
      lockfile: dependencies.lockfile,
      checked: dependencies.packages.length,
      findings: dependencies.findings.length,
      online: dependencies.online,
      notes: dependencies.notes,
    },
    server,
    sandbox,
    policy: { enabled, documents: policy.length },
    summary,
    ok: summary.critical === 0 && summary.high === 0,
  }
}

function secretFinding(finding: SecretFinding): SecurityFinding {
  return {
    severity: finding.severity,
    id: `secret:${finding.rule}`,
    category: "secret",
    message: `${finding.description} detected; value redacted`,
    file: finding.file,
    line: finding.line,
    fingerprint: finding.fingerprint,
  }
}

function dependencyFinding(finding: DependencyFinding): SecurityFinding {
  const severity = finding.severity === "critical" ? "critical" : finding.severity === "high" ? "high" : "medium"
  return {
    severity,
    id: `dependency:${finding.id}`,
    category: "dependency",
    message: `${finding.package}@${finding.version} is affected by ${finding.id}${finding.summary ? `: ${finding.summary}` : ""}`,
    evidence: finding.fixed?.length ? `fixed in ${finding.fixed.join(", ")}` : undefined,
  }
}

function summarize(findings: readonly SecurityFinding[]): Record<Severity, number> {
  const summary: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const finding of findings) summary[finding.severity]++
  return summary
}

async function collectFiles(root: string) {
  const files = await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: root, onlyFiles: true, dot: true }))
  return files
    .filter((file) => !file.split(/[\\/]/).some((part) => ["node_modules", ".git", "dist", "build", "target", "vendor", ".venv"].includes(part)))
    .filter((file) => /\.(?:[cm]?[jt]sx?|py|go|rs|java|cs|rb|php|json|jsonc|ya?ml|toml|md|txt|env|sh|ps1|bash|zsh|fish|ini|cfg|conf)$/i.test(file))
    .slice(0, 5_000)
}

export function auditMarkdown(report: AuditReport) {
  const lines = ["# OCX security audit", ""]
  lines.push(`- Generated: ${report.generatedAt}`)
  lines.push(`- Root: \`${report.root}\``)
  lines.push(`- Result: ${report.ok ? "no high or critical findings" : "high/critical findings present"}`)
  lines.push(`- Findings: ${report.findings.length} (critical ${report.summary.critical}, high ${report.summary.high}, medium ${report.summary.medium}, low ${report.summary.low}, info ${report.summary.info})`)
  lines.push("")
  lines.push("## Coverage", "")
  lines.push(
    `- Secrets: ${report.secrets.scanned} file(s) scanned, ${report.secrets.skipped} skipped (${report.secrets.allowlisted} user-allowlisted)`,
  )
  lines.push(`- Dependencies: ${report.dependencies.checked} package(s); lockfile ${report.dependencies.lockfile ?? "none"}; online=${report.dependencies.online}`)
  lines.push(`- Server: default bind ${report.server.defaultBind}; password configured=${report.server.passwordConfigured}`)
  lines.push(`- Sandbox: ${report.sandbox.status}${report.sandbox.backend ? ` (${report.sandbox.backend})` : ""}`)
  lines.push(`- Policy profile: ${report.policy.enabled ? "installed" : "not installed"}`)
  lines.push("")
  if (report.findings.length === 0) {
    lines.push("No findings were produced by the configured checks in this run.")
    return lines.join("\n")
  }
  lines.push("## Findings", "")
  for (const finding of report.findings) {
    lines.push(`- [${finding.severity}] ${finding.id}: ${finding.message}${finding.file ? ` (${finding.file}${finding.line ? `:${finding.line}` : ""})` : ""}`)
    if (finding.evidence) lines.push(`  - ${finding.evidence}`)
  }
  lines.push("")
  lines.push("## Notes", "")
  for (const note of report.dependencies.notes) lines.push(`- ${note}`)
  for (const note of report.server.notes) lines.push(`- ${note}`)
  for (const note of report.sandbox.notes) lines.push(`- ${note}`)
  return lines.join("\n")
}

export function assertReportOk(report: AuditReport) {
  if (!report.ok) throw new OcxError("security-findings", "security audit produced high or critical findings", 1)
}
