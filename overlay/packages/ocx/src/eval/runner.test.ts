import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import { loadRuns, runEval } from "./runner.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-eval-test-"))
const paths = resolvePaths(
  {
    OCX_DATA_DIR: path.join(root, "data"),
    OCX_CONFIG_DIR: path.join(root, "config"),
    OCX_TMP_DIR: path.join(root, "tmp"),
    OCX_CACHE_DIR: path.join(root, "cache"),
    OCX_STATE_DIR: path.join(root, "state"),
  },
  root,
)
const agent = path.join(root, "agent.ts")
fs.writeFileSync(
  agent,
  'import fs from "node:fs"\nfs.mkdirSync("src", { recursive: true })\nfs.writeFileSync("src/math.ts", "export function add(a: number, b: number): number { return a + b }\\n")\n',
)

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("evaluation harness", () => {
  test("runs a deterministic task in an isolated workspace with a supplied agent", async () => {
    const run = await runEval({
      paths,
      model: "test/model",
      taskIds: ["typescript-add"],
      agentCommand: [process.execPath, agent],
      timeoutMs: 120_000,
      keep: false,
    })
    expect(run.tasks).toHaveLength(1)
    expect(run.tasks[0]?.passed).toBe(true)
    expect(run.tasks[0]?.testExitCode).toBe(0)
    expect(run.summary.successRate).toBe(100)
    expect(run.notes.some((note) => note.includes("token usage"))).toBe(true)
    const saved = loadRuns(paths)
    expect(saved).toHaveLength(1)
    expect(fs.readdirSync(path.join(paths.tmp, "eval"))).toHaveLength(0)
  })
})
