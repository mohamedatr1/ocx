import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { detectProject } from "./detect.js"
import { executableAvailable, runCheck, runChecks, runFixes } from "./runner.js"
import { reportMarkdown, summarize, verificationOk } from "./report.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-quality-"))
fs.writeFileSync(
  path.join(root, "package.json"),
  JSON.stringify({ name: "fixture", scripts: { test: "bun test", lint: "bun run lint.ts", "format:check": "bun run format.ts" } }),
)
fs.writeFileSync(path.join(root, "bun.lock"), "{}\n")
fs.writeFileSync(path.join(root, "lint.ts"), "process.exit(0)\n")
fs.writeFileSync(path.join(root, "format.ts"), "process.exit(1)\n")

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

function baseResult(name: string) {
  return { name, kind: "test" as const, command: "x", args: [] as string[], source: "test", status: "failed" as const, exitCode: 1, durationMs: 1, timedOut: false, truncated: false, stdout: "", stderr: "" }
}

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

  test("never passes a verification run with zero executed checks", () => {
    expect(verificationOk({ passed: 0, failed: 0, skipped: 2, "not-applicable": 0, "not-verified": 0, total: 2 })).toMatchObject({ ok: false, exitCode: 3, executed: 0 })
    expect(verificationOk({ passed: 1, failed: 0, skipped: 1, "not-applicable": 0, "not-verified": 0, total: 2 })).toMatchObject({ ok: true, exitCode: 0, executed: 1 })
    expect(verificationOk({ passed: 0, failed: 1, skipped: 1, "not-applicable": 0, "not-verified": 0, total: 2 })).toMatchObject({ ok: false, exitCode: 1, executed: 1 })
  })

  test("redacts secrets from verification report files", () => {
    const token = "ghp_" + "a".repeat(36)
    const report = {
      format: "ocx-verify-report" as const,
      version: 1 as const,
      generatedAt: new Date(0).toISOString(),
      root: root,
      mode: "all" as const,
      changedFiles: [],
      checks: [{ ...baseResult("leak"), stdout: `token=${token}`, stderr: "" }],
      summary: { passed: 0, failed: 1, skipped: 0, "not-applicable": 0, "not-verified": 0, total: 1 },
      ok: false,
      notes: [],
    }
    expect(reportMarkdown(report)).not.toContain(token)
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

  test("runs fixable and unfixable fix commands without claiming success", async () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-fix-"))
    try {
      fs.writeFileSync(path.join(repo, "fixed.txt"), "before\n")
      fs.writeFileSync(path.join(repo, "fix.ts"), 'import fs from "node:fs"; fs.writeFileSync("fixed.txt", "after")\n')
      fs.writeFileSync(path.join(repo, "fail.ts"), "process.exit(1)\n")
      const git = Bun.spawnSync({ cmd: ["git", "init", "-q"], cwd: repo })
      expect(git.exitCode).toBe(0)
      expect(Bun.spawnSync({ cmd: ["git", "add", "fixed.txt"], cwd: repo }).exitCode).toBe(0)
      const results = await runFixes(
        [
          { name: "fixable", kind: "format", command: process.execPath, args: ["fix.ts"], source: "fixture", fix: { command: process.execPath, args: ["fix.ts"] } },
          { name: "unfixable", kind: "format", command: process.execPath, args: ["fail.ts"], source: "fixture", fix: { command: process.execPath, args: ["fail.ts"] } },
        ],
        { cwd: repo, timeoutMs: 10_000 },
        1,
      )
      expect(results.find((result) => result.check === "fixable")?.status).toBe("passed")
      expect(results.find((result) => result.check === "fixable")?.diff).toContain("after")
      expect(results.find((result) => result.check === "unfixable")?.status).toBe("failed")
      expect(results.find((result) => result.check === "unfixable")?.diff).toBe("")
      expect(fs.readFileSync(path.join(repo, "fixed.txt"), "utf8")).toBe("after")
    } finally {
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("does not leak provider credentials into verification commands", async () => {
    const previous = process.env.OCX_QUALITY_SECRET
    process.env.OCX_QUALITY_SECRET = "must-not-leak"
    try {
      const result = await runCheck(
        { name: "env", kind: "test", command: process.execPath, args: ["-e", "console.log(process.env.OCX_QUALITY_SECRET ?? 'absent')"], source: "test" },
        { cwd: root, timeoutMs: 10_000 },
      )
      expect(result.status).toBe("passed")
      expect(result.stdout.trim()).toBe("absent")
    } finally {
      if (previous === undefined) delete process.env.OCX_QUALITY_SECRET
      else process.env.OCX_QUALITY_SECRET = previous
    }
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
