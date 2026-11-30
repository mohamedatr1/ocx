import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, spyOn, test } from "bun:test"
import { defaultConfig } from "../config.js"
import { openIndex } from "./store.js"
import { buildIndex } from "./builder.js"
import { dependencies, impact, indexStatus, resolveProject, searchFiles, searchSymbols, explain } from "./query.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-"))
const paths = { root, indexDb: path.join(root, "index.db"), backups: path.join(root, "backups"), data: root, tmp: path.join(root, "tmp") }
const config = defaultConfig()
config.index.maxFiles = 1000

function write(file: string, content: string) {
  const target = path.join(root, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
}

write("package.json", '{"name":"fixture","scripts":{"test":"bun test"}}')
write("src/math.ts", "export function add(a: number, b: number) { return a + b }\nexport function sub(a: number, b: number) { return a - b }\n")
write("src/app.ts", 'import { add } from "./math"\nexport function label() { return add(2, 3) }\n')
write("test/app.test.ts", 'import { label } from "../src/app"\nconsole.log(label())\n')
write(".env", "AWS_ACCESS_KEY_ID=" + "AKIA" + "IOSFODNN7EXAMPLQ\n")
write("ignored/secret.ts", "export const ignored = true\n")
write(".gitignore", "ignored/\n")

const opened = openIndex(paths as never)

afterAll(() => {
  opened.db.close()
  fs.rmSync(root, { recursive: true, force: true })
})

describe("project index", () => {
  test("builds and skips sensitive and ignored files", async () => {
    const stats = await buildIndex({ root, db: opened.db, config, full: true })
    expect(stats.files).toBeGreaterThanOrEqual(3)
    expect(stats.symbols).toBeGreaterThanOrEqual(3)
    expect(stats.phasesMs.enumerate).toBeGreaterThanOrEqual(0)
    expect(stats.phasesMs.read).toBeGreaterThanOrEqual(0)
    expect(stats.phasesMs.transaction).toBeGreaterThanOrEqual(0)
    const journal = opened.db.query("PRAGMA journal_mode").get() as { journal_mode?: string }
    expect(String(journal.journal_mode).toLowerCase()).toBe("wal")
    const status = indexStatus(opened.db, stats.projectId)
    expect(status.files).toBeGreaterThanOrEqual(3)
    const pathsInIndex = opened.db.query("SELECT path FROM files WHERE project_id = ?").all(stats.projectId) as { path: string }[]
    expect(pathsInIndex.some((row) => row.path === ".env")).toBe(false)
    expect(pathsInIndex.some((row) => row.path.includes("ignored"))).toBe(false)
  })

  test("refreshes only changed paths and removes deleted files", async () => {
    write("src/extra.ts", "export function extra() { return 1 }\n")
    const added = await buildIndex({ root, db: opened.db, config, full: false, refresh: ["src/extra.ts"] })
    expect(added.indexed).toBe(1)
    const project = resolveProject(opened.db, root)
    expect((opened.db.query("SELECT 1 FROM symbols WHERE project_id = ? AND name = 'extra'").get(project.id))).toBeTruthy()
    fs.rmSync(path.join(root, "src/extra.ts"))
    const removed = await buildIndex({ root, db: opened.db, config, full: false, refresh: ["src/extra.ts"] })
    expect(removed.removed).toBe(1)
    expect((opened.db.query("SELECT 1 FROM symbols WHERE project_id = ? AND name = 'extra'").get(project.id))).toBeFalsy()
  })

  test("answers search, symbol and dependency queries", async () => {
    const project = resolveProject(opened.db, root)
    const hits = searchFiles(opened.db, project.id, "label")
    expect(hits.some((hit) => hit.path === "src/app.ts")).toBe(true)
    const symbols = searchSymbols(opened.db, project.id, "add")
    expect(symbols.some((symbol) => symbol.name === "add" && symbol.path === "src/math.ts")).toBe(true)
    const deps = dependencies(opened.db, project.id, "src/app.ts")
    expect(deps.imports.some((item) => item.resolved === "src/math.ts")).toBe(true)
    const report = impact(opened.db, project.id, "src/math.ts")
    expect(report.directImporters).toContain("src/app.ts")
    const appReport = impact(opened.db, project.id, "src/app.ts")
    expect(appReport.relatedTests).toContain("test/app.test.ts")
    const details = explain(opened.db, project.id, "src/math.ts")
    expect(details.symbols.some((symbol) => symbol.name === "add")).toBe(true)
    const call = opened.db
      .query("SELECT callee_name FROM call_edges c JOIN files f ON f.id = c.from_file_id WHERE f.project_id = ? AND f.path = 'src/app.ts'")
      .all(project.id) as { callee_name: string }[]
    expect(call.some((item) => item.callee_name === "add")).toBe(true)
    const links = opened.db
      .query("SELECT target_path FROM test_links WHERE project_id = ? AND test_path = 'test/app.test.ts'")
      .all(project.id) as { target_path: string }[]
    expect(links.some((item) => item.target_path === "src/app.ts")).toBe(true)
  })

  test("aborted builds fail before mutating the index", async () => {
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-abort-"))
    const db = openIndex({ root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") } as never)
    try {
      fs.writeFileSync(path.join(repo, "a.ts"), "export const a = 1\n")
      const controller = new AbortController()
      controller.abort()
      await expect(buildIndex({ root: repo, db: db.db, config, full: true, signal: controller.signal })).rejects.toThrow(/cancelled/)
      expect(db.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 0 })
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("fails safely when the parsed-content memory bound is exceeded", async () => {
    const bounded = { ...config, index: { ...config.index, maxFileBytes: 2 * 1024 * 1024, maxBuildBytes: 1024 * 1024 } }
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-memory-"))
    const db = openIndex({ root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") } as never)
    try {
      fs.writeFileSync(path.join(repo, "large.ts"), "export const large = '" + "x".repeat(1_100_000) + "'\n")
      await expect(buildIndex({ root: repo, db: db.db, config: bounded, full: true })).rejects.toThrow(/memory limit exceeded/)
      expect(db.db.query("SELECT COUNT(*) AS count FROM files").get()).toEqual({ count: 0 })
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("bounds file FTS preview while retaining symbols for a large changed file", async () => {
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-fts-"))
    const db = openIndex({ root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") } as never)
    try {
      fs.writeFileSync(path.join(repo, "large.ts"), "// " + "x".repeat(300_000) + "\nexport function boundedPreview() { return 1 }\n")
      const stats = await buildIndex({ root: repo, db: db.db, config, full: true })
      const row = db.db.query("SELECT LENGTH(content) AS length FROM file_fts WHERE project_id = ? AND path = 'large.ts'").get(stats.projectId) as { length: number }
      expect(row.length).toBe(262_144)
      expect(db.db.query("SELECT 1 FROM symbols WHERE project_id = ? AND name = 'boundedPreview'").get(stats.projectId)).toBeTruthy()
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("full builds skip redundant per-file FTS scans", async () => {
    const spy = spyOn(opened.db, "run")
    try {
      await buildIndex({ root, db: opened.db, config, full: true })
      const statements = spy.mock.calls.map((call) => String(call[0]))
      expect(statements.filter((sql) => sql.includes("DELETE FROM file_fts WHERE project_id = ? AND path = ?"))).toHaveLength(0)
      expect(statements.filter((sql) => sql.includes("DELETE FROM symbol_fts WHERE project_id = ? AND path = ?"))).toHaveLength(0)
    } finally {
      spy.mockRestore()
    }
  })

  test("never indexes OCX/OpenCode private roots", async () => {
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-private-"))
    const db = openIndex({ root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") } as never)
    try {
      fs.mkdirSync(path.join(repo, "src"), { recursive: true })
      fs.mkdirSync(path.join(repo, "private"), { recursive: true })
      fs.writeFileSync(path.join(repo, "src", "public.ts"), "export function publicApi() { return 1 }\n")
      fs.writeFileSync(path.join(repo, "private", "secret-note.ts"), "export const privateNote = true\n")
      const stats = await buildIndex({
        root: repo,
        db: db.db,
        config,
        full: true,
        privateRoots: [path.join(repo, "private")],
      })
      const pathsInIndex = db.db.query("SELECT path FROM files WHERE project_id = ?").all(stats.projectId) as { path: string }[]
      expect(pathsInIndex.some((row) => row.path === "private/secret-note.ts")).toBe(false)
      expect(pathsInIndex.some((row) => row.path === "src/public.ts")).toBe(true)
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("does not delete rows when enumeration is capped", async () => {
    const original = config.index.maxFiles
    config.index.maxFiles = 1
    try {
      const build = await buildIndex({ root, db: opened.db, config, full: false })
      expect(build.truncated).toBe(true)
      const project = resolveProject(opened.db, root)
      const count = opened.db.query("SELECT COUNT(*) AS count FROM files WHERE project_id = ?").get(project.id) as { count: number }
      expect(count.count).toBeGreaterThan(1)
    } finally {
      config.index.maxFiles = original
    }
  })

  test("removes a tracked file deleted from the worktree", async () => {
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-git-"))
    const repoPaths = { root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") }
    const db = openIndex(repoPaths as never)
    try {
      fs.writeFileSync(path.join(repo, "tracked.ts"), "export function tracked() {}\n")
      expect(Bun.spawnSync({ cmd: ["git", "init", "-q"], cwd: repo }).exitCode).toBe(0)
      expect(Bun.spawnSync({ cmd: ["git", "add", "tracked.ts"], cwd: repo }).exitCode).toBe(0)
      await buildIndex({ root: repo, db: db.db, config, full: true })
      fs.rmSync(path.join(repo, "tracked.ts"))
      const update = await buildIndex({ root: repo, db: db.db, config, full: false })
      expect(update.removed).toBeGreaterThanOrEqual(1)
      const project = resolveProject(db.db, repo)
      expect(db.db.query("SELECT COUNT(*) AS count FROM files WHERE project_id = ?").get(project.id)).toEqual({ count: 0 })
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("removes stale symbol FTS rows and does not multiply duplicate names", async () => {
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-symbol-"))
    const repoPaths = { root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") }
    const db = openIndex(repoPaths as never)
    try {
      fs.mkdirSync(path.join(repo, "src"), { recursive: true })
      fs.writeFileSync(path.join(repo, "src/a.ts"), "export function init() {}\n")
      fs.writeFileSync(path.join(repo, "src/b.ts"), "export function init() {}\n")
      const first = await buildIndex({ root: repo, db: db.db, config, full: true })
      expect(searchSymbols(db.db, first.projectId, "init", 20)).toHaveLength(2)
      fs.rmSync(path.join(repo, "src/a.ts"))
      const second = await buildIndex({ root: repo, db: db.db, config, full: false })
      const hits = searchSymbols(db.db, second.projectId, "init", 20)
      expect(hits).toHaveLength(1)
      expect(hits[0]?.path).toBe("src/b.ts")
      const stale = db.db.query("SELECT COUNT(*) AS count FROM symbol_fts WHERE project_id = ? AND path = ?").get(second.projectId, "src/a.ts") as { count: number }
      expect(stale.count).toBe(0)
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("renames a file without leaving stale symbol paths", async () => {
    const repo = fs.mkdtempSync(path.join(os.homedir(), ".ocx-index-rename-"))
    const repoPaths = { root: repo, indexDb: path.join(repo, "index.db"), backups: path.join(repo, "backups"), data: repo, tmp: path.join(repo, "tmp") }
    const db = openIndex(repoPaths as never)
    try {
      fs.mkdirSync(path.join(repo, "src"), { recursive: true })
      fs.writeFileSync(path.join(repo, "src", "old.ts"), "export function renamedApi() { return 1 }\n")
      await buildIndex({ root: repo, db: db.db, config, full: true })
      fs.renameSync(path.join(repo, "src", "old.ts"), path.join(repo, "src", "new.ts"))
      const second = await buildIndex({ root: repo, db: db.db, config, full: false })
      expect(second.renamed).toBe(1)
      const rows = db.db.query("SELECT s.name, f.path FROM symbols s JOIN files f ON f.id = s.file_id WHERE s.project_id = ? AND s.name = 'renamedApi'").all(second.projectId) as { name: string; path: string }[]
      expect(rows).toEqual([{ name: "renamedApi", path: "src/new.ts" }])
      const oldFts = db.db.query("SELECT COUNT(*) AS count FROM symbol_fts WHERE project_id = ? AND path = 'src/old.ts'").get(second.projectId) as { count: number }
      expect(oldFts.count).toBe(0)
    } finally {
      db.db.close()
      fs.rmSync(repo, { recursive: true, force: true })
    }
  })

  test("updates incrementally and removes deleted files", async () => {
    write("src/new.ts", "export function created() { return 1 }\n")
    const first = await buildIndex({ root, db: opened.db, config, full: false })
    expect(first.indexed).toBeGreaterThanOrEqual(1)
    fs.rmSync(path.join(root, "src/new.ts"))
    const second = await buildIndex({ root, db: opened.db, config, full: false })
    expect(second.removed).toBeGreaterThanOrEqual(1)
    const project = resolveProject(opened.db, root)
    const remaining = opened.db.query("SELECT path FROM files WHERE project_id = ? AND path = 'src/new.ts'").all(project.id)
    expect(remaining).toHaveLength(0)
  })
})
