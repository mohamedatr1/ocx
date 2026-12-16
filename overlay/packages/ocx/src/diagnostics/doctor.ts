import fs from "node:fs"
import { Database } from "bun:sqlite"
import { loadConfig } from "../config.js"
import type { OcxPaths, OpencodePaths } from "../paths.js"
import { opencodePaths } from "../paths.js"
import { OCX_BUILD_COMMIT, OCX_UPSTREAM_VERSION, OCX_VERSION } from "../version.js"
import { OcxError } from "../util/errors.js"
import { fileSize } from "../util/fs.js"
import { topLevel } from "../util/git.js"
import { which } from "../util/process.js"
import { quickCheck } from "../storage/db.js"
import { latestProject, openIndex } from "../index/store.js"
import { openMemory } from "../memory/store.js"
import { inspectSandbox } from "../security/sandbox.js"
import { inspectServer } from "../security/server.js"
import { effectivePolicy, profileEnabled } from "../security/profile.js"
import { auditLogPath } from "../security/audit-log.js"

export type DoctorCheck = {
  readonly id: string
  readonly status: "ok" | "warning" | "error" | "info"
  readonly message: string
  readonly detail?: unknown
}

export type DoctorAction = {
  readonly id: string
  readonly severity: "error" | "warning" | "info"
  readonly title: string
  readonly command?: string
}

export type DoctorReport = {
  readonly format: "ocx-doctor"
  readonly version: 1
  readonly generatedAt: string
  readonly ocx: { version: string; upstream: string; build: string; platform: string; arch: string; bun: string }
  readonly paths: OcxPaths
  readonly opencode: OpencodePaths
  readonly checks: DoctorCheck[]
  readonly actions: DoctorAction[]
  readonly summary: { ok: number; warning: number; error: number; info: number }
}

export async function runDoctor(options: { paths: OcxPaths; full?: boolean; cwd?: string; env?: NodeJS.ProcessEnv }): Promise<DoctorReport> {
  const paths = options.paths
  const env = options.env ?? process.env
  const opencode = opencodePaths(env)
  const checks: DoctorCheck[] = []
  const add = (id: string, status: DoctorCheck["status"], message: string, detail?: unknown) => {
    checks.push({ id, status, message, detail })
  }

  add("runtime", "ok", `Bun ${Bun.version} on ${process.platform}/${process.arch}`)
  add("version", "ok", `OCX ${OCX_VERSION}, upstream ${OCX_UPSTREAM_VERSION}, build ${OCX_BUILD_COMMIT.slice(0, 12)}`)

  const config = await loadConfig(paths)
  add("config", config.exists ? "ok" : "info", config.exists ? `config loaded from ${config.path}` : "no OCX config file yet; defaults are in use")

  for (const [name, directory] of Object.entries({
    config: paths.config,
    data: paths.data,
    state: paths.state,
    cache: paths.cache,
    log: paths.log,
  })) {
    if (!fs.existsSync(directory)) {
      add(`dir.${name}`, "info", `${directory} does not exist yet`)
      continue
    }
    try {
      fs.accessSync(directory, fs.constants.W_OK)
      add(`dir.${name}`, "ok", directory)
    } catch (cause) {
      add(`dir.${name}`, "error", `cannot write ${directory}: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }

  add("opencode.config", fs.existsSync(opencode.config) ? "ok" : "info", opencode.config)
  add("opencode.db", fs.existsSync(opencode.db) ? "ok" : "info", opencode.db)
  add("opencode.cli", fs.existsSync(opencode.cliConfig) ? "ok" : "info", opencode.cliConfig)

  checkDatabase("index", paths.indexDb, add, options.full)
  checkDatabase("memory", paths.memoryDb, add, options.full)

  if (fs.existsSync(paths.indexDb)) {
    try {
      const opened = openIndex(paths)
      try {
        const project = latestProject(opened.db)
        add("index.project", project ? "ok" : "info", project ? `last project: ${project.root}` : "no indexed project yet")
      } finally {
        opened.db.close()
      }
    } catch (cause) {
      add("index.open", "error", `index database failed to open: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  } else {
    add("index.project", "info", 'no project index yet; run "ocx index build"')
  }

  if (fs.existsSync(paths.memoryDb)) {
    try {
      const opened = openMemory(paths)
      opened.db.close()
      add("memory.open", "ok", "memory database opens")
    } catch (cause) {
      add("memory.open", "error", `memory database failed to open: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  } else {
    add("memory", "info", "memory database has not been created")
  }
  add("memory.enabled", config.config.memory.enabled ? "ok" : "info", config.config.memory.enabled ? "memory is enabled" : "memory is disabled (opt-in)")

  const gitRoot = options.cwd ? await topLevel(options.cwd) : undefined
  add("cwd", "info", options.cwd ?? process.cwd())
  add("git", gitRoot ? "ok" : "info", gitRoot ? `git root: ${gitRoot}` : "current directory is not inside a git repository")

  for (const [name, command] of Object.entries({ git: "git", bun: "bun", ffmpeg: "ffmpeg", arecord: "arecord", parecord: "parecord", piper: "piper", whisper: "whisper-cli", bwrap: "bwrap", podman: "podman" })) {
    const found = which(command)
    add(`tool.${name}`, found ? "ok" : "info", found ?? `${command} not found on PATH`)
  }

  const models = fs.existsSync(paths.models) ? fs.readdirSync(paths.models).filter((file) => /\.(bin|gguf|onnx)$/i.test(file)) : []
  add("voice.models", models.length > 0 ? "ok" : "info", models.length > 0 ? models.join(", ") : "no local voice model installed")

  const server = await inspectServer({ live: false, env })
  add("security.server", server.findings.some((finding) => finding.severity === "high") ? "error" : "ok", server.findings.length > 0 ? server.findings.map((finding) => finding.message).join("; ") : "no server exposure findings in static checks")

  const sandbox = await inspectSandbox({ verify: false })
  add("security.sandbox", sandbox.status === "not-requested" ? "info" : sandbox.status === "verified" ? "ok" : "warning", sandbox.detail)

  const policy = await effectivePolicy(options.cwd ?? process.cwd(), env)
  add("security.profile", profileEnabled(policy) ? "ok" : "info", profileEnabled(policy) ? "OCX security profile is installed" : "OCX security profile is not installed")
  add("security.audit-log", fs.existsSync(auditLogPath(paths)) ? "ok" : "info", auditLogPath(paths))

  if (options.full) {
    add("security.audit-size", "info", `${fileSize(auditLogPath(paths))} bytes`)
  }

  const summary = checks.reduce(
    (acc, check) => {
      acc[check.status]++
      return acc
    },
    { ok: 0, warning: 0, error: 0, info: 0 },
  )

  return {
    format: "ocx-doctor",
    version: 1,
    generatedAt: new Date().toISOString(),
    ocx: {
      version: OCX_VERSION,
      upstream: OCX_UPSTREAM_VERSION,
      build: OCX_BUILD_COMMIT,
      platform: process.platform,
      arch: process.arch,
      bun: Bun.version,
    },
    paths,
    opencode,
    checks,
    actions: recommendActions(checks),
    summary,
  }
}

/** Small, safe remediation hints. Nothing here mutates the installation. */
function recommendActions(checks: DoctorCheck[]): DoctorAction[] {
  const byID = new Map(checks.map((check) => [check.id, check]))
  const actions: DoctorAction[] = []
  const add = (action: DoctorAction) => {
    if (!actions.some((item) => item.id === action.id)) actions.push(action)
  }

  const config = byID.get("config")
  if (config?.status === "info") add({ id: "config.init", severity: "info", title: "Create an editable OCX config file", command: "ocx config init" })

  for (const check of checks) {
    if (check.id.startsWith("dir.") && check.status === "error") {
      add({ id: "dir.permissions", severity: "error", title: `Fix permissions for ${check.id.slice(4)}: ${check.message}` })
    }
  }
  if (byID.get("db.index")?.status === "error" || byID.get("index.open")?.status === "error") {
    add({ id: "index.rebuild", severity: "error", title: "Back up the index database, then rebuild it", command: "ocx index build" })
  }
  if (byID.get("index.project")?.status === "info") add({ id: "index.build", severity: "info", title: "Build the project index", command: "ocx index build" })
  if (byID.get("db.memory")?.status === "error" || byID.get("memory.open")?.status === "error") {
    add({ id: "memory.backup", severity: "error", title: "Back up the memory database before retrying", command: "ocx memory export --file <backup.json>" })
  }
  if (byID.get("tool.git")?.status !== "ok") {
    add({ id: "git.install", severity: "info", title: "Install Git for repository-aware indexing and verification" })
  }
  const voiceModels = byID.get("voice.models")
  if (voiceModels?.status === "info") add({ id: "voice.setup", severity: "info", title: "Set up local voice dictation (optional)", command: "ocx voice setup --model base" })
  if (byID.get("security.server")?.status === "error") {
    add({ id: "server.exposure", severity: "error", title: "Inspect and close the exposed engine server", command: "ocx security server" })
  }
  if (byID.get("security.profile")?.status === "info") {
    add({ id: "profile.install", severity: "info", title: "Install the OCX security profile (optional)", command: "ocx security profile install" })
  }
  if (byID.get("security.sandbox")?.status === "warning") {
    add({ id: "sandbox.review", severity: "warning", title: "Review sandbox availability for untrusted execution", command: "ocx security sandbox" })
  }
  const order = { error: 0, warning: 1, info: 2 }
  return actions.sort((a, b) => order[a.severity] - order[b.severity])
}

function checkDatabase(name: string, file: string, add: (id: string, status: DoctorCheck["status"], message: string, detail?: unknown) => void, full?: boolean) {
  if (!fs.existsSync(file)) {
    add(`db.${name}`, "info", `${file} does not exist yet`)
    return
  }
  try {
    const db = new Database(file, { readonly: true })
    try {
      if (full) {
        const check = quickCheck(db)
        add(`db.${name}`, check === "ok" ? "ok" : "error", `${file} (${fileSize(file)} bytes): ${check}`)
      } else {
        add(`db.${name}`, "ok", `${file} (${fileSize(file)} bytes)`)
      }
    } finally {
      db.close()
    }
  } catch (cause) {
    add(`db.${name}`, "error", `${file} could not be opened: ${cause instanceof Error ? cause.message : String(cause)}`)
  }
}

export function doctorMarkdown(report: DoctorReport) {
  const lines = ["# OCX doctor", ""]
  lines.push(`- OCX ${report.ocx.version} (upstream ${report.ocx.upstream}, build ${report.ocx.build.slice(0, 12)})`)
  lines.push(`- Runtime ${report.ocx.bun} on ${report.ocx.platform}/${report.ocx.arch}`)
  lines.push(`- Generated ${report.generatedAt}`)
  lines.push("")
  lines.push(`Summary: ${report.summary.ok} ok, ${report.summary.warning} warning, ${report.summary.error} error, ${report.summary.info} info`)
  lines.push("")
  for (const check of report.checks) {
    const icon = check.status === "ok" ? "OK" : check.status === "warning" ? "WARN" : check.status === "error" ? "ERR" : "INFO"
    lines.push(`- [${icon}] ${check.id}: ${check.message}`)
  }
  if (report.actions.length > 0) {
    lines.push("")
    lines.push("Next steps:")
    for (const action of report.actions) {
      lines.push(`- [${action.severity}] ${action.title}${action.command ? ` -> \`${action.command}\`` : ""}`)
    }
  }
  lines.push("")
  lines.push("Paths:")
  for (const [name, value] of Object.entries(report.paths)) lines.push(`- ${name}: ${value}`)
  lines.push("")
  lines.push("Engine paths (read-only):")
  for (const [name, value] of Object.entries(report.opencode)) lines.push(`- ${name}: ${value}`)
  return lines.join("\n")
}

export function assertDoctorOk(report: DoctorReport) {
  if (report.summary.error > 0) throw new OcxError("doctor", `${report.summary.error} doctor check(s) failed`, 1)
}
