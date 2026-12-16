import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { runDoctor } from "./doctor.js"
import { resolvePaths } from "../paths.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-doctor-test-"))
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

describe("doctor", () => {
  test("produces a structured report without private values", async () => {
    const report = await runDoctor({ paths, cwd: root, env: { ...process.env, OPENCODE_SERVER_PASSWORD: "super-secret" } })
    expect(report.format).toBe("ocx-doctor")
    expect(report.ocx.upstream).toBe("2.4.3")
    expect(report.checks.some((check) => check.id === "config")).toBe(true)
    expect(report.checks.some((check) => check.id === "security.sandbox")).toBe(true)
    expect(Array.isArray(report.actions)).toBe(true)
    expect(report.actions.every((action) => action.id && action.title)).toBe(true)
    expect(report.actions.length).toBeLessThanOrEqual(12)
    const text = JSON.stringify(report)
    expect(text).not.toContain("super-secret")
  })

  test("full mode checks database integrity when files exist", async () => {
    fs.mkdirSync(paths.data, { recursive: true })
    const report = await runDoctor({ paths, full: true, cwd: root, env: { ...process.env } })
    expect(report.summary).toBeDefined()
    expect(report.paths.indexDb).toBe(paths.indexDb)
  })
})
