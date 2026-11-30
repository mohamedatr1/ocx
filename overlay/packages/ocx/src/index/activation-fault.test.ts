import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, expect, test } from "bun:test"
import { defaultConfig } from "../config.js"
import { rebuildIndex, recoverIndexRebuild } from "./activation.js"
import { openIndex } from "./store.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-activation-fault-"))
const repo = path.join(root, "repo")
fs.mkdirSync(path.join(repo, "src"), { recursive: true })
fs.writeFileSync(path.join(repo, "src", "a.ts"), "export function alpha() { return 1 }\n")
const paths = { root, indexDb: path.join(root, "data", "index.db"), backups: path.join(root, "backups"), data: path.join(root, "data"), tmp: path.join(root, "tmp") } as any
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

test("recovers after SIGKILL at every activation phase", async () => {
  await rebuildIndex({ paths, root: repo, config: defaultConfig() })
  const script = path.resolve(import.meta.dir, "../../../../scripts/activation-fault-child.ts")
  for (const phase of ["snapshot", "build", "before-checkpoint", "checkpoint", "after-checkpoint", "before-activate", "after-previous", "after-activate", "before-temp-remove"]) {
    const result = Bun.spawnSync({
      cmd: ["bun", script, phase, root, repo, paths.indexDb, paths.backups, paths.data, paths.tmp],
      stdout: "pipe",
      stderr: "pipe",
      timeout: 60_000,
    })
    expect(result.exitCode).not.toBe(0)
    recoverIndexRebuild(paths)
    const opened = openIndex(paths)
    try {
      expect(opened.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 1 })
    } finally {
      opened.db.close()
    }
  }
}, 120_000)
