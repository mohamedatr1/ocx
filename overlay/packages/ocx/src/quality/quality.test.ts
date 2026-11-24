import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { detectProject } from "./detect.js"
import { executableAvailable, runCheck, runChecks } from "./runner.js"
import { summarize } from "./report.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-quality-"))
fs.writeFileSync(
  path.join(root, "package.json"),
  JSON.stringify({ name: "fixture", scripts: { test: "bun test", lint: "bun run lint.ts", "format:check": "bun run format.ts" } }),
)
fs.writeFileSync(path.join(root, "bun.lock"), "{}\n")
fs.writeFileSync(path.join(root, "lint.ts"), "process.exit(0)\n")
fs.writeFileSync(path.join(root, "format.ts"), "process.exit(1)\n")

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("quality gate", () => {
  test("detects scripts and package manager", async () => {
    const detection = await detectProject(root)
    expect(detection.packageManager).toBe("bun")
    expect(detection.checks.some((check) => check.name === "test")).toBe(true)
    expect(detection.checks.some((check) => check.name === "lint")).toBe(true)
    expect(detection.checks.some((check) => check.name === "format")).toBe(true)
  })

  test("runs argv commands and records real status", async () => {
    const detection = await detectProject(root)
    const results = await runChecks(detection.checks, { cwd: root, timeoutMs: 60_000 })
    const lint = results.find((result) => result.name === "lint")
    const format = results.find((result) => result.name === "format")
    expect(lint?.status).toBe("passed")
    expect(format?.status).toBe("failed")
    expect(format?.exitCode).toBe(1)
    expect(summarize(results).failed).toBeGreaterThanOrEqual(1)
  })

  test("reports a missing executable as skipped, never passed", async () => {
    const result = await runCheck(
      { name: "missing", kind: "test", command: "ocx-definitely-missing-command", args: [], source: "test" },
      { cwd: root, timeoutMs: 1_000 },
    )
    expect(result.status).toBe("skipped")
    expect(result.reason).toContain("not found")
    expect(executableAvailable("ocx-definitely-missing-command")).toBe(false)
  })

  test("times out instead of reporting a pass", async () => {
    const result = await runCheck(
      { name: "sleep", kind: "test", command: process.execPath, args: ["-e", "await Bun.sleep(5000)"], source: "test" },
      { cwd: root, timeoutMs: 500 },
    )
    expect(result.status).toBe("failed")
    expect(result.timedOut).toBe(true)
  })
})
