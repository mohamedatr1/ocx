import { defaultConfig, loadConfig } from "@opencode/ocx/config"
import { runDoctor, doctorMarkdown } from "@opencode/ocx/diagnostics/doctor"
import { resolvePaths } from "@opencode/ocx/paths"
import { upstreamChangelog, upstreamCheck, upstreamStatus } from "@opencode/ocx/upstream/service"
import { activateUpdate, checkUpdate, rollbackUpdate, stageUpdate, updateEndpoint } from "@opencode/ocx/update/service"
import { OcxError } from "@opencode/ocx/util/errors"
import { color, confirm, field, heading, isInteractive, line, printJson } from "@opencode/ocx/util/output"
import { selfCommand } from "@opencode/ocx/util/self"
import { OCX_BUILD_COMMIT, OCX_UPSTREAM_VERSION, OCX_VERSION } from "@opencode/ocx/version"
import { Ocx } from "../../ocx"
import { ocxHandler } from "./_run"

export const doctor = ocxHandler(Ocx.doctor, async (input) => {
  const paths = resolvePaths()
  const report = await runDoctor({ paths, full: input.full, cwd: process.cwd() })
  if (input.json) printJson(report)
  else line(doctorMarkdown(report))
  if (report.summary.error > 0) process.exitCode = 1
})

export const version = ocxHandler(Ocx.version, async (input) => {
  const paths = resolvePaths()
  // Version output must remain available for troubleshooting even when the
  // config file is corrupt; fall back to defaults instead of throwing.
  let config = defaultConfig()
  try {
    config = (await loadConfig(paths)).config
  } catch {}
  const value = {
    ocx: OCX_VERSION,
    upstream: OCX_UPSTREAM_VERSION,
    build: OCX_BUILD_COMMIT,
    platform: process.platform,
    arch: process.arch,
    bun: Bun.version,
    executable: process.execPath,
    update: {
      channel: config.update.channel,
      endpoint: updateEndpoint(config),
      requireSignature: config.update.requireSignature,
    },
  }
  if (input.json) return printJson(value)
  heading(`OCX ${value.ocx}`)
  field("Engine version", value.upstream)
  field("Build", value.build)
  field("Platform", `${value.platform}/${value.arch}`)
  field("Runtime", `Bun ${value.bun}`)
  field("Update channel", `${value.update.channel}${value.update.requireSignature ? " (signed)" : ""}`)
  field("Update endpoint", value.update.endpoint)
  field("Executable", value.executable)
})

export const update = ocxHandler(Ocx.update, async (input) => {
  const paths = resolvePaths()
  const loaded = await loadConfig(paths)
  if (input.rollback) {
    const result = await rollbackUpdate({})
    if (input.json) printJson(result)
    else line(`Rollback ${result.method}. Restart ocx to use the previous version.`)
    return
  }
  const check = await checkUpdate({ paths, config: loaded.config })
  if (input.json) {
    if (input.check || !check.updateAvailable) printJson(check)
  } else if (!check.updateAvailable) {
    line(`OCX ${check.current} is up to date (channel ${check.channel}).`)
    for (const note of check.notes) line(color.dim(note))
  } else {
    line(`OCX ${check.latest} is available on channel ${check.channel} (current ${check.current}).`)
    for (const note of check.notes) line(color.dim(note))
    if (!check.artifact) {
      line("No artifact is published for this platform.")
      process.exitCode = 3
      return
    }
    field("Artifact", check.artifact.file)
    field("SHA-256", check.artifact.sha256)
  }
  if (input.check) return
  if (!check.updateAvailable) return
  if (!input.yes && !input.stage) {
    if (!isInteractive()) {
      throw new OcxError("update-confirm", "refusing to update without --yes in a non-interactive session", 2)
    }
    if (!(await confirm(`Download and activate OCX ${check.latest}?`, true))) return
  }
  const staged = await stageUpdate({ paths, config: loaded.config })
  if (input.stage) {
    if (input.json) return printJson({ check, staged })
    line(color.green(`OCX ${check.latest} downloaded and SHA-256 verified.`))
    if (!check.signatureVerified) line(color.yellow("The update manifest is not signed; only HTTPS and SHA-256 were verified."))
    field("Staged", staged.staged)
    line("Not activated. Run `ocx update --yes` or activate the staged binary explicitly.")
    return
  }
  const activated = await activateUpdate({ paths, staged: staged.staged, version: check.latest, sha256: check.artifact?.sha256 })
  if (input.json) printJson({ check, activated })
  else if (activated.method === "scheduled-windows-swap") {
    line(color.green(`OCX ${check.latest} staged and scheduled for activation after this process exits.`))
    field("Backup", activated.backup)
    field("Result", activated.resultFile ?? "n/a")
  } else {
    line(color.green(`OCX ${check.latest} activated and verified.`))
    line(`Backup: ${activated.backup}`)
  }
})

export const upstreamStatusHandler = ocxHandler(Ocx.upstream.commands.status, async (input) => {
  const report = await upstreamStatus(process.cwd())
  if (input.json) printJson(report)
  else {
    heading("Upstream status")
    field("Lock file", report.lockFile)
    field("Baseline", report.baseline)
    field("Locked commit", report.lockedCommit)
    field("Current commit", report.currentCommit ?? "n/a")
    field("Matches", report.matches === null ? "unknown" : String(report.matches))
    if (report.sourceRoot) field("Source root", report.sourceRoot)
    if (report.dirty) line("Working tree is dirty.")
    for (const note of report.notes) line(`  ${note}`)
  }
  if (report.matches === false) process.exitCode = 1
})

export const upstreamCheckHandler = ocxHandler(Ocx.upstream.commands.check, async (input) => {
  const report = await upstreamCheck(process.cwd())
  if (input.json) printJson(report)
  else {
    heading("Upstream check")
    field("Repository", report.repository)
    field("Baseline", report.baseline)
    field("Latest tag", report.latestTag ?? "unknown")
    field("Update available", String(report.updateAvailable))
    for (const tag of report.tags) line(`  ${tag}`)
    for (const note of report.notes) line(`  ${note}`)
  }
})

export const upstreamChangelogHandler = ocxHandler(Ocx.upstream.commands.changelog, async (input) => {
  const commits = await upstreamChangelog(process.cwd(), input.limit)
  if (input.json) return printJson({ commits })
  if (commits.length === 0) return line("No commits between the pinned upstream baseline and HEAD.")
  for (const commit of commits) line(commit)
})

export const native = ocxHandler(Ocx.native, async (input) => {
  const command = selfCommand()
  const proc = Bun.spawn({
    cmd: [...command, ...input.args],
    stdio: ["inherit", "inherit", "inherit"],
    env: { ...process.env, OCX_NATIVE: "1" },
  })
  const code = await proc.exited
  process.exitCode = code
})
