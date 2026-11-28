import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, expect, test } from "bun:test"
import { defaultConfig } from "../config.js"
import { rebuildIndex, recoverIndexRebuild } from "./activation.js"
import { openIndex } from "./store.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-rebuild-"))
const repo = path.join(root, "repo")
fs.mkdirSync(path.join(repo, "src"), { recursive: true })
fs.writeFileSync(path.join(repo, "src", "a.ts"), "export function alpha() { return 1 }\n")
const paths = { root, indexDb: path.join(root, "data", "index.db"), backups: path.join(root, "backups"), data: path.join(root, "data"), tmp: path.join(root, "tmp") } as any
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

test("builds a temporary index and activates it", async () => {
  const stats = await rebuildIndex({ paths, root: repo, config: defaultConfig() })
  expect(stats.files).toBe(1)
  expect(stats.symbols).toBeGreaterThan(0)
  expect(fs.existsSync(paths.indexDb)).toBe(true)
  const opened = openIndex(paths)
  try {
    expect(opened.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 1 })
  } finally {
    opened.db.close()
  }
})

test("keeps one previous index and restores it after interruption", async () => {
  await rebuildIndex({ paths, root: repo, config: defaultConfig() })
  expect(fs.existsSync(`${paths.indexDb}.previous`)).toBe(true)
  fs.rmSync(paths.indexDb)
  expect(recoverIndexRebuild(paths)).toBe("restored")
  expect(fs.existsSync(paths.indexDb)).toBe(true)
})

test("removes abandoned temporary data without replacing the active index", async () => {
  fs.writeFileSync(`${paths.indexDb}.rebuild`, "not a database")
  fs.writeFileSync(`${paths.indexDb}.rebuild-journal`, "stale journal")
  expect(recoverIndexRebuild(paths)).toBe("cleaned")
  expect(fs.existsSync(`${paths.indexDb}.rebuild`)).toBe(false)
  expect(fs.existsSync(`${paths.indexDb}.rebuild-journal`)).toBe(false)
  const opened = openIndex(paths)
  try {
    expect(opened.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 1 })
  } finally {
    opened.db.close()
  }
})

test("preserves active index when activation is refused before rename", async () => {
  await expect(rebuildIndex({
    paths,
    root: repo,
    config: defaultConfig(),
    fault: (phase) => { if (phase === "before-activate") throw new Error("injected activation failure") },
  })).rejects.toThrow(/injected/)
  const opened = openIndex(paths)
  try {
    expect(opened.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 1 })
  } finally {
    opened.db.close()
  }
})

test("restores previous index when failure occurs between activation renames", async () => {
  await expect(rebuildIndex({
    paths,
    root: repo,
    config: defaultConfig(),
    fault: (phase) => { if (phase === "after-previous") throw new Error("injected between renames") },
  })).rejects.toThrow(/injected/)
  expect(recoverIndexRebuild(paths)).toBe("restored")
  const opened = openIndex(paths)
  try {
    expect(opened.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 1 })
  } finally {
    opened.db.close()
  }
})

test("recovers a healthy new index after failure following activation", async () => {
  await expect(rebuildIndex({
    paths,
    root: repo,
    config: defaultConfig(),
    fault: (phase) => { if (phase === "after-activate") throw new Error("injected after activation") },
  })).rejects.toThrow(/injected/)
  expect(fs.existsSync(paths.indexDb)).toBe(true)
  expect(recoverIndexRebuild(paths)).toBe("cleaned")
  const opened = openIndex(paths)
  try {
    expect(opened.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 1 })
  } finally {
    opened.db.close()
  }
})
