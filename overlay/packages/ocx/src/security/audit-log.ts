import fs from "node:fs"
import path from "node:path"
import { OCX_VERSION } from "../version.js"
import { OcxError } from "../util/errors.js"
import { ensureDir } from "../util/fs.js"
import type { OcxPaths } from "../paths.js"
import { redact, redactDeep } from "./redact.js"

export type AuditEvent = {
  readonly event: string
  readonly [key: string]: unknown
}

const MAX_BYTES = 5 * 1024 * 1024
const MAX_FILES = 3

export function auditLogPath(paths: OcxPaths) {
  return path.join(paths.log, "security.jsonl")
}

export function appendAudit(paths: OcxPaths, event: AuditEvent): boolean {
  try {
    ensureDir(paths.log)
    const file = auditLogPath(paths)
    rotate(paths)
    const safe = redactDeep(event)
    const record = {
      time: new Date().toISOString(),
      version: OCX_VERSION,
      platform: process.platform,
      pid: process.pid,
      ...(typeof safe === "object" && safe !== null ? safe : {}),
    }
    fs.appendFileSync(file, JSON.stringify(record) + "\n", { mode: 0o600 })
    try {
      fs.chmodSync(file, 0o600)
    } catch {}
    return true
  } catch {
    return false
  }
}

function rotate(paths: OcxPaths) {
  const file = auditLogPath(paths)
  const stat = fs.statSync(file, { throwIfNoEntry: false })
  if (!stat || stat.size < MAX_BYTES) return
  for (let index = MAX_FILES - 1; index >= 1; index--) {
    const from = `${file}.${index}`
    const to = `${file}.${index + 1}`
    if (fs.existsSync(from)) fs.renameSync(from, to)
  }
  fs.renameSync(file, `${file}.1`)
}

export function readAudit(paths: OcxPaths, limit = 100): AuditEvent[] {
  const file = auditLogPath(paths)
  if (!fs.existsSync(file)) return []
  const lines = fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean)
  const parsed: AuditEvent[] = []
  for (const line of lines.slice(-limit)) {
    try {
      parsed.push(JSON.parse(line) as AuditEvent)
    } catch {
      parsed.push({ event: "audit.unparseable", line: redact(line).slice(0, 200) })
    }
  }
  return parsed
}

export function clearAudit(paths: OcxPaths) {
  const file = auditLogPath(paths)
  if (!fs.existsSync(file)) return 0
  const size = fs.statSync(file).size
  fs.rmSync(file, { force: true })
  for (let index = 1; index <= MAX_FILES; index++) fs.rmSync(`${file}.${index}`, { force: true })
  return size
}

export function requireAudit(paths: OcxPaths, event: AuditEvent) {
  if (!appendAudit(paths, event)) {
    throw new OcxError("audit-write", "could not write the OCX audit log", 1)
  }
}
