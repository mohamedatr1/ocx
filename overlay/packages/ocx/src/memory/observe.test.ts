import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import { memoryProject, openMemory } from "./store.js"
import { observeOutcome } from "./observe.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-observe-"))
const paths = resolvePaths({ OCX_DATA_DIR: path.join(root, "data"), OCX_CONFIG_DIR: path.join(root, "config"), OCX_TMP_DIR: path.join(root, "tmp") }, root)
const opened = openMemory(paths)
const project = await memoryProject(opened.db, root)
afterAll(() => { opened.db.close(); fs.rmSync(root, { recursive: true, force: true }) })

describe("workflow observation", () => {
  test("creates review-only proposals and does not duplicate them", () => {
    const outcome = { outcome: "success" as const, task: "verify change", files: ["src/a.ts"], commands: [{ command: "bun test", exitCode: 0 }], evidence: "tree:abc" }
    const first = observeOutcome(opened.db, project.id, outcome)
    expect(first.length).toBeGreaterThan(0)
    expect(first[0]?.status).toBe("proposed")
    const second = observeOutcome(opened.db, project.id, outcome)
    expect(second).toHaveLength(0)
  })
})
