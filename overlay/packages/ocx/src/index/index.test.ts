import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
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
    const status = indexStatus(opened.db, stats.projectId)
    expect(status.files).toBeGreaterThanOrEqual(3)
    const pathsInIndex = opened.db.query("SELECT path FROM files WHERE project_id = ?").all(stats.projectId) as { path: string }[]
    expect(pathsInIndex.some((row) => row.path === ".env")).toBe(false)
    expect(pathsInIndex.some((row) => row.path.includes("ignored"))).toBe(false)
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
    const details = explain(opened.db, project.id, "src/math.ts")
    expect(details.symbols.some((symbol) => symbol.name === "add")).toBe(true)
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
