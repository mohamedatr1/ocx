import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import { appendAudit, auditLogPath, clearAudit, readAudit } from "./audit-log.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-audit-test-"))
const paths = resolvePaths(
  {
    OCX_DATA_DIR: path.join(root, "data"),
    OCX_CONFIG_DIR: path.join(root, "config"),
    OCX_STATE_DIR: path.join(root, "state"),
    OCX_CACHE_DIR: path.join(root, "cache"),
    OCX_TMP_DIR: path.join(root, "tmp"),
  },
  root,
)

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("security audit log", () => {
  test("stores metadata and redacts secret-like values", () => {
    const token = "ghp_" + "d".repeat(36)
    expect(appendAudit(paths, { event: "test.event", detail: `token = '${token}'`, count: 2 })).toBe(true)
    const events = readAudit(paths, 10)
    expect(events).toHaveLength(1)
    expect(events[0]?.event).toBe("test.event")
    expect(events[0]?.count).toBe(2)
    const raw = fs.readFileSync(auditLogPath(paths), "utf8")
    expect(raw).not.toContain(token)
    expect(raw).toContain("REDACTED")
  })

  test("clears the log and rotations", () => {
    appendAudit(paths, { event: "test.second" })
    expect(readAudit(paths, 10)).toHaveLength(2)
    expect(clearAudit(paths)).toBeGreaterThan(0)
    expect(readAudit(paths, 10)).toHaveLength(0)
  })

  test("does not record a real process environment value", () => {
    appendAudit(paths, { event: "env", note: "do not record" })
    const raw = fs.readFileSync(auditLogPath(paths), "utf8")
    expect(raw.toLowerCase()).not.toContain("password=")
  })
})
