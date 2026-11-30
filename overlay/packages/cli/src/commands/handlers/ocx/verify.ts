import fs from "node:fs"
import path from "node:path"
import { loadConfig } from "@opencode/ocx/config"
import { resolvePaths } from "@opencode/ocx/paths"
import { detectProject } from "@opencode/ocx/quality/detect"
import { reportMarkdown, summarize, type SecuritySummary, type VerifyReport } from "@opencode/ocx/quality/report"
import { displayCommand, runChecks, runFixes } from "@opencode/ocx/quality/runner"
import { captureTreeIdentity, summarizeVerification, verificationEvidence } from "@opencode/ocx/quality/verification"
import { gateDiff } from "@opencode/ocx/quality/gate"
import { createIgnore } from "@opencode/ocx/index/ignore"
import { openIndex } from "@opencode/ocx/index/store"
import { impact, resolveProject } from "@opencode/ocx/index/query"
import { repoSecretAllowlist } from "@opencode/ocx/security/allowlist"
import { appendAudit } from "@opencode/ocx/security/audit-log"
import { scanDependencies } from "@opencode/ocx/security/deps"
import { MAX_SCAN_FILES, scanFiles } from "@opencode/ocx/security/secrets"
import { OcxError } from "@opencode/ocx/util/errors"
import { ensureDir, isInside } from "@opencode/ocx/util/fs"
import { changedFiles, git, stagedContent, topLevel, trackedFiles } from "@opencode/ocx/util/git"
import { color, confirm, field, heading, isInteractive, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

export const verify = ocxHandler(Ocx.verify, async (input) => {
  if ([input.changed, input.staged, input.impact].filter(Boolean).length > 1) {
    throw new OcxError("verify-mode", "--changed, --staged and --impact are mutually exclusive", 2)
  }
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const cwd = process.cwd()
  const root = (await topLevel(cwd)) ?? cwd
  const detection = await detectProject(root)
  const mode = input.staged ? "staged" : input.impact ? "impact" : input.changed ? "changed" : "all"
  const files = mode === "all" ? [] : await changedFiles(root, mode === "staged")

  if (input.dryRun) {
    if (input.format === "json") {
      printJson({ root, mode, changedFiles: files, checks: detection.checks, unavailable: detection.unavailable, notes: detection.notes })
    } else {
      heading("Verification plan (dry run)")
      field("Project", root)
      field("Ecosystems", detection.ecosystems.join(", ") || "none")
      for (const check of detection.checks) line(`  ${check.kind.padEnd(10)} ${displayCommand(check.command, check.args)}  (${check.source})`)
      for (const item of detection.unavailable) line(color.yellow(`  skipped: ${item.name}: ${item.reason}`))
      for (const note of detection.notes) line(color.dim(note))
    }
    return
  }

  if (detection.checks.length === 0) {
    if (input.format === "json") {
      printJson({ root, mode, ok: false, checks: [], unavailable: detection.unavailable, notes: detection.notes })
    } else {
      heading("Verification")
      line("No supported checks were detected.")
      for (const item of detection.unavailable) line(`  ${item.name}: ${item.reason}`)
      for (const note of detection.notes) line(color.dim(note))
    }
    process.exitCode = 3
    return
  }

  if (!input.yes && !isInteractive()) {
    throw new OcxError("verify-confirm", "refusing to run project commands without --yes in a non-interactive session", 2)
  }
  if (!input.yes) {
    line("The following project commands will run:")
    for (const check of detection.checks) line(`  ${displayCommand(check.command, check.args)}`)
    if (!(await confirm("Run these checks?", true))) return
  }

  const timeoutMs = optional(input.timeout) ?? config.quality.timeoutMs
  const notes = [...detection.notes]
  if (input.impact) {
    const opened = openIndex(paths)
    try {
      const project = resolveProject(opened.db, root)
      for (const file of files.slice(0, 40)) {
        try {
          const report = impact(opened.db, project.id, file)
          const tests = report.relatedTests.slice(0, 3).join(", ")
          notes.push(
            `impact ${file}: ${report.directImporters.length} direct importer(s), ${report.referencedSymbols.length} referenced symbol(s)${tests ? `; related tests: ${tests}` : ""}`,
          )
        } catch {
          notes.push(`impact ${file}: not indexed or unreadable`)
        }
      }
    } catch (error) {
      notes.push(`impact analysis unavailable: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      opened.db.close()
    }
  }
  if (input.fix) {
    const fixes = await runFixes(detection.checks, { cwd: root, timeoutMs }, config.quality.autoFixRetries)
    for (const fix of fixes) {
      notes.push(`fix ${fix.check}: ${fix.status}${fix.diff ? " (workspace diff captured)" : " (no diff)"}`)
    }
  }
  const treeBefore = await captureTreeIdentity(root)
  const results = await runChecks(detection.checks, { cwd: root, timeoutMs })
  const treeAfter = await captureTreeIdentity(root)
  const evidence = results.map((result) => verificationEvidence(result, { currentTree: treeAfter, recordedTree: treeBefore }))
  const verification = summarizeVerification(evidence)
  if (treeBefore.digest !== treeAfter.digest) notes.push("source tree changed while checks were running; affected evidence is marked STALE")

  let security: SecuritySummary | undefined
  if (input.security) {
    const gitRoot = await topLevel(root)
    const scanRoot = gitRoot ?? root
    let scanFilesList: string[]
    let content: ((file: string) => string | undefined) | undefined
    if (mode === "staged") {
      scanFilesList = files
      const staged = new Map<string, string | undefined>()
      for (const file of files) staged.set(file, await stagedContent(root, file))
      content = (file) => staged.get(file)
    } else if (mode === "changed" || mode === "impact") {
      scanFilesList = files
    } else if (gitRoot) {
      scanFilesList = await trackedFiles(gitRoot)
    } else {
      const ignore = createIgnore(root)
      const ownRoots = [paths.data, paths.config, paths.state, paths.cache, paths.tmp].map((directory) => path.resolve(directory))
      scanFilesList = (await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: root, onlyFiles: true, dot: true })))
        .filter((file) => !ignore.ignores(file))
        .filter((file) => !ownRoots.some((directory) => isInside(directory, path.resolve(root, file))))
    }
    const secrets = scanFiles(scanRoot, scanFilesList.slice(0, MAX_SCAN_FILES), { content })
    const dependencies = await scanDependencies(scanRoot, { online: config.security.osvOnline })
    security = {
      secrets: { findings: secrets.findings.length, scanned: secrets.scanned, skipped: secrets.skipped, allowlisted: secrets.allowlisted },
      dependencies: {
        findings: dependencies.findings.length,
        checked: dependencies.packages.length,
        online: dependencies.online,
        note: dependencies.notes.join("; ") || undefined,
      },
    }
    for (const finding of secrets.findings) notes.push(`secret ${finding.rule} at ${finding.file}:${finding.line} [${finding.fingerprint}]`)
    for (const finding of dependencies.findings) notes.push(`dependency ${finding.id} affects ${finding.package}@${finding.version}`)
    if (secrets.allowlisted > 0) notes.push(`${secrets.allowlisted} file(s) were skipped by the trusted user secret allowlist`)
    if (repoSecretAllowlist(scanRoot)) {
      notes.push("repository .ocxsecretignore was ignored; use OCX_SECRET_ALLOWLIST or the OCX config directory")
    }
  }

  const summary = summarize(results, security)
  const securityFailed = Boolean(security && (security.secrets.findings > 0 || security.dependencies.findings > 0))
  let gate: ReturnType<typeof gateDiff> | undefined
  if (input.gate) {
    const diff = await git(root, ["diff", "HEAD", "--no-color", "--binary"])
    gate = gateDiff(diff.code === 0 ? diff.stdout : "")
    notes.push(...gate.notes)
    for (const finding of gate.findings) notes.push(`gate ${finding.blocking ? "BLOCK" : "advisory"} ${finding.rule} ${finding.file}:${finding.line}`)
  }
  const ok = verification.ok && !securityFailed && (gate?.ok ?? true)
  const report: VerifyReport = {
    format: "ocx-verify-report",
    version: 1,
    generatedAt: new Date().toISOString(),
    root,
    mode,
    changedFiles: files,
    checks: results,
    security,
    summary,
    verification: { tree: treeAfter, evidence, summary: verification },
    gate,
    ok,
    notes,
  }
  appendAudit(paths, { event: "verify.run", root, mode, ok, state: verification.state, tree: treeAfter.digest, checks: results.length, failed: summary.failed })

  const reportFile = optional(input.report)
  if (reportFile) {
    const target = path.resolve(reportFile)
    ensureDir(path.dirname(target))
    fs.writeFileSync(target, reportMarkdown(report) + "\n")
    notes.push(`report written to ${target}`)
  }

  if (input.format === "json") {
    printJson(report)
  } else if (input.format === "markdown") {
    line(reportMarkdown(report))
  } else {
    heading("Verification")
    field("Project", root)
    field("Result", ok ? color.green("PASSED") : color.red("FAILED"))
    field("Verification state", verification.state)
    if (gate) field("Implementation gate", gate.ok ? "PASSED" : "BLOCKED")
    field("Tree", `${treeAfter.commit} ${treeAfter.digest.slice(0, 12)}`)
    for (const item of evidence) {
      const status = item.state === "VERIFIED" ? color.green(item.state) : item.state === "FAILED" ? color.red(item.state) : color.yellow(item.state)
      line(`  ${status.padEnd(18)} ${item.name} (${item.durationMs}ms)`)
      if (item.state !== "VERIFIED" && item.reason) line(`    ${item.reason}`)
    }
    if (security) {
      line(`  secrets: ${security.secrets.findings} finding(s), ${security.secrets.scanned} file(s) scanned`)
      line(`  dependencies: ${security.dependencies.findings} finding(s), ${security.dependencies.checked} package(s) checked, online=${security.dependencies.online}`)
    }
    for (const note of notes) line(color.dim(note))
  }
  if (!ok) process.exitCode = verification.ok ? 1 : verification.exitCode
})
