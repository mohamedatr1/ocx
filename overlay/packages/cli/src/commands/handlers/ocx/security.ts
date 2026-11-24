import fs from "node:fs"
import path from "node:path"
import { loadConfig } from "@opencode/ocx/config"
import { opencodePaths, resolvePaths } from "@opencode/ocx/paths"
import { auditMarkdown, runAudit } from "@opencode/ocx/security/audit"
import { appendAudit, auditLogPath, clearAudit, readAudit } from "@opencode/ocx/security/audit-log"
import { repoSecretAllowlist } from "@opencode/ocx/security/allowlist"
import { scanDependencies } from "@opencode/ocx/security/deps"
import { effectivePolicy, installProfile, OCX_PERMISSION_RULES, OCX_POLICY_RULES, opencodeConfigFile, profileEnabled, uninstallProfile } from "@opencode/ocx/security/profile"
import { scanFiles } from "@opencode/ocx/security/secrets"
import { inspectSandbox } from "@opencode/ocx/security/sandbox"
import { inspectServer } from "@opencode/ocx/security/server"
import { OcxError } from "@opencode/ocx/util/errors"
import { ensureDir, isInside } from "@opencode/ocx/util/fs"
import { changedFiles, listFiles, stagedContent, topLevel, trackedFiles } from "@opencode/ocx/util/git"
import { createIgnore } from "@opencode/ocx/index/ignore"
import { color, confirm, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

export const secrets = ocxHandler(Ocx.security.commands.secrets, async (input) => {
  const paths = resolvePaths()
  const cwd = process.cwd()
  const gitRoot = await topLevel(cwd)
  const root = input.path.length > 0 ? cwd : gitRoot ?? cwd
  let files: string[]
  let content: ((file: string) => string | undefined) | undefined
  if (input.staged) {
    files = (await changedFiles(root, true)).filter((file) => !file.endsWith("/"))
    const staged = new Map<string, string | undefined>()
    for (const file of files) staged.set(file, await stagedContent(root, file))
    content = (file) => staged.get(file)
  } else if (input.changed) {
    files = await changedFiles(root)
  } else if (input.path.length > 0) {
    files = (await Promise.all(input.path.map((item) => expandPath(cwd, item)))).flat()
  } else if (gitRoot) {
    files = await trackedFiles(gitRoot)
  } else {
    files = await expandPath(cwd, ".")
  }
  if (input.all && gitRoot) files = await listFiles(gitRoot)
  if (input.path.length === 0) {
    const ownRoots = [paths.data, paths.config, paths.state, paths.cache, paths.tmp].map((directory) => path.resolve(directory))
    files = files.filter((file) => {
      const absolute = path.resolve(root, file)
      return !ownRoots.some((directory) => isInside(directory, absolute))
    })
  }
  const result = scanFiles(root, files, { content })
  appendAudit(paths, { event: "security.secrets", files: files.length, findings: result.findings.length, staged: input.staged, changed: input.changed })
  if (input.json) {
    printJson({ scanned: result.scanned, skipped: result.skipped, allowlisted: result.allowlisted, errors: result.errors, findings: result.findings })
  } else {
    heading("Secret scan")
    field("Files scanned", String(result.scanned))
    field("Skipped", String(result.skipped))
    if (result.allowlisted > 0) field("User-allowlisted", String(result.allowlisted))
    if (repoSecretAllowlist(root)) line(color.yellow("Repository .ocxsecretignore was ignored; use a trusted user allowlist."))
    for (const finding of result.findings) {
      line(`${severityColor(finding.severity)} ${finding.rule} ${finding.file}:${finding.line}:${finding.column} [${finding.fingerprint}]`)
    }
    if (result.findings.length === 0) line(color.green("No secret patterns detected by the configured rules."))
    if (result.errors.length > 0) line(color.yellow(`${result.errors.length} file(s) could not be read`))
  }
  if (result.findings.length > 0) process.exitCode = 1
})

export const deps = ocxHandler(Ocx.security.commands.deps, async (input) => {
  const paths = resolvePaths()
  const report = await scanDependencies(process.cwd(), { online: input.online })
  appendAudit(paths, { event: "security.deps", lockfile: report.lockfile, packages: report.packages.length, findings: report.findings.length, online: report.online })
  if (input.json) {
    printJson(report)
  } else {
    heading("Dependency scan")
    field("Lockfile", report.lockfile ?? "none")
    field("Packages", String(report.packages.length))
    field("Online lookup", String(report.online))
    for (const finding of report.findings) {
      line(`${severityColor(finding.severity)} ${finding.package}@${finding.version} ${finding.id} (${finding.severity})`)
    }
    if (report.findings.length === 0 && report.online) line(color.green("No advisories were returned for the scanned packages."))
    for (const note of report.notes) line(color.dim(note))
  }
  if (report.findings.length > 0) process.exitCode = 1
})

export const status = ocxHandler(Ocx.security.commands.status, async (input) => {
  const paths = resolvePaths()
  const loaded = await loadConfig(paths)
  const policy = await effectivePolicy(process.cwd())
  const server = await inspectServer({ live: false })
  const sandbox = await inspectSandbox({ verify: false })
  const report = {
    profile: { configured: loaded.config.security.profile, installed: profileEnabled(policy), documents: policy.length },
    audit: { enabled: loaded.config.security.audit, path: auditLogPath(paths) },
    server,
    sandbox,
    osvOnlineDefault: loaded.config.security.osvOnline,
  }
  appendAudit(paths, { event: "security.status" })
  if (input.json) return printJson(report)
  heading("Security status")
  field("Configured profile", report.profile.configured)
  field("OCX rules installed", String(report.profile.installed))
  field("Policy documents", String(report.profile.documents))
  field("Audit log", report.audit.path)
  field("Server default bind", report.server.defaultBind)
  field("Server password set", String(report.server.passwordConfigured))
  field("Sandbox", `${report.sandbox.status}${report.sandbox.backend ? ` (${report.sandbox.backend})` : ""}`)
  field("OSV online default", String(report.osvOnlineDefault))
})

export const audit = ocxHandler(Ocx.security.commands.audit, async (input) => {
  const paths = resolvePaths()
  const report = await runAudit({ root: process.cwd(), paths, online: input.online, live: input.live })
  appendAudit(paths, { event: "security.audit", ok: report.ok, findings: report.findings.length })
  if (input.json) printJson(report)
  else line(auditMarkdown(report))
  if (!report.ok) process.exitCode = 1
})

export const logs = ocxHandler(Ocx.security.commands.logs, async (input) => {
  const paths = resolvePaths()
  if (input.clear) {
    if (!input.yes && !(await confirm("Delete the local security audit log?", false))) return
    const bytes = clearAudit(paths)
    if (input.json) return printJson({ cleared: true, bytes })
    return line(`Cleared ${bytes} bytes from ${auditLogPath(paths)}`)
  }
  const events = readAudit(paths, input.limit)
  if (input.json) return printJson({ path: auditLogPath(paths), events })
  heading("Security audit log")
  field("File", auditLogPath(paths))
  if (events.length === 0) return line("No events recorded.")
  for (const event of events) line(JSON.stringify(event))
})

export const report = ocxHandler(Ocx.security.commands.report, async (input) => {
  const paths = resolvePaths()
  const auditReport = await runAudit({ root: process.cwd(), paths, online: input.online })
  const markdown = auditMarkdown(auditReport)
  const file = optional(input.file)
  if (file) {
    const target = path.resolve(file)
    ensureDir(path.dirname(target))
    fs.writeFileSync(target, markdown + "\n")
    if (input.json) return printJson({ file: target, ok: auditReport.ok })
    line(`Wrote ${target}`)
  } else if (input.json) {
    printJson(auditReport)
  } else {
    line(markdown)
  }
  if (!auditReport.ok) process.exitCode = 1
})

export const sandbox = ocxHandler(Ocx.security.commands.sandbox, async (input) => {
  const report = await inspectSandbox({ verify: input.verify })
  if (input.json) return printJson(report)
  heading("Sandbox")
  field("Status", report.status)
  if (report.backend) field("Backend", report.backend)
  field("Detail", report.detail)
  for (const candidate of report.candidates) line(`  ${candidate.name}: ${candidate.path} (${candidate.note})`)
  for (const note of report.notes) line(color.dim(note))
})

export const server = ocxHandler(Ocx.security.commands.server, async (input) => {
  const report = await inspectServer({ live: input.live })
  if (input.json) printJson(report)
  else {
    heading("Server exposure")
    field("Default bind", report.defaultBind)
    field("Password configured", String(report.passwordConfigured))
    if (report.service) {
      field("Service URL", report.service.url)
      field("Service loopback", String(report.service.loopback))
    }
    for (const finding of report.findings) line(severityColor(finding.severity) + " " + finding.message)
    for (const note of report.notes) line(color.dim(note))
  }
  if (report.findings.some((finding) => finding.severity === "high")) process.exitCode = 1
})

export const profileShow = ocxHandler(Ocx.security.commands.profile.commands.show, async (input) => {
  const policy = await effectivePolicy(process.cwd())
  const data = {
    ocxPermissions: OCX_PERMISSION_RULES,
    ocxPolicies: OCX_POLICY_RULES,
    installed: profileEnabled(policy),
    effective: policy,
  }
  if (input.json) return printJson(data)
  heading("OCX security profile")
  line(`Installed: ${data.installed}`)
  line("Permissions (ask/deny):")
  for (const rule of OCX_PERMISSION_RULES) line(`  ${rule.effect.padEnd(5)} ${rule.action} ${rule.resource}`)
  line("Policies (allow/deny):")
  for (const rule of OCX_POLICY_RULES) line(`  ${rule.effect.padEnd(5)} ${rule.action} ${rule.resource}`)
  line("")
  line("Effective documents:")
  for (const document of policy) line(`  [${document.source}] ${document.file}: ${document.permissions.length} permission(s), ${document.policies.length} policy rule(s)`)
})

export const profileStatus = ocxHandler(Ocx.security.commands.profile.commands.status, async (input) => {
  const policy = await effectivePolicy(process.cwd())
  const enabled = profileEnabled(policy)
  const file = opencodeConfigFile(opencodePaths())
  if (input.json) return printJson({ installed: enabled, config: file, documents: policy.length })
  line(enabled ? color.green("OCX security profile is installed.") : "OCX security profile is not installed.")
  field("OpenCode config", file)
})

export const profileInstall = ocxHandler(Ocx.security.commands.profile.commands.install, async (input) => {
  const paths = resolvePaths()
  if (!input.yes) {
    if (!(await confirm("Add the conservative OCX rules to your global OpenCode config? A backup will be created.", false))) return
  }
  const result = await installProfile(paths, opencodePaths())
  appendAudit(paths, { event: "security.profile.install", file: result.file, permissions: result.addedPermissions, policies: result.addedPolicies })
  if (input.json) return printJson(result)
  if (!result.changed) return line("The OCX profile is already installed; no changes made.")
  line(`Installed ${result.addedPermissions} permission rule(s) and ${result.addedPolicies} policy rule(s) in ${result.file}`)
  if (result.backup) line(`Backup: ${result.backup}`)
})

export const profileUninstall = ocxHandler(Ocx.security.commands.profile.commands.uninstall, async (input) => {
  const paths = resolvePaths()
  if (!input.yes) {
    if (!(await confirm("Remove only OCX-owned rules from your global OpenCode config?", false))) return
  }
  const result = await uninstallProfile(paths, opencodePaths())
  appendAudit(paths, { event: "security.profile.uninstall", file: result.file, permissions: result.removedPermissions, policies: result.removedPolicies })
  if (input.json) return printJson(result)
  if (!result.changed) return line("No OCX-owned rules were found; no changes made.")
  line(`Removed ${result.removedPermissions} permission rule(s) and ${result.removedPolicies} policy rule(s) from ${result.file}`)
  if (result.backup) line(`Backup: ${result.backup}`)
})

function severityColor(severity: string) {
  if (severity === "critical" || severity === "high") return color.red(`[${severity}]`)
  if (severity === "medium") return color.yellow(`[${severity}]`)
  return color.dim(`[${severity}]`)
}

async function expandPath(cwd: string, target: string) {
  const resolved = path.resolve(cwd, target)
  const stat = fs.statSync(resolved, { throwIfNoEntry: false })
  if (!stat) throw new OcxError("path-missing", `path does not exist: ${resolved}`, 2)
  if (stat.isFile()) return [path.relative(cwd, resolved).replaceAll("\\", "/")]
  const ignore = createIgnore(resolved)
  const files = await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: resolved, onlyFiles: true, dot: true }))
  return files
    .filter((file) => !ignore.ignores(file))
    .map((file) => path.relative(cwd, path.join(resolved, file)).replaceAll("\\", "/"))
}
