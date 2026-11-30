import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { defaultConfig } from "../config.js"
import { buildIndex } from "./builder.js"
import { projectDna } from "./dna.js"
import { openIndex } from "./store.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-dna-"))
const paths = { root, indexDb: path.join(root, "index.db"), backups: path.join(root, "backups"), data: root, tmp: path.join(root, "tmp") }
const opened = openIndex(paths as never)
afterAll(() => { opened.db.close(); fs.rmSync(root, { recursive: true, force: true }) })

describe("project DNA", () => {
  test("summarizes languages, entry points, exports and tests deterministically", async () => {
    fs.mkdirSync(path.join(root, "src"), { recursive: true })
    fs.writeFileSync(path.join(root, "package.json"), '{"name":"fixture","dependencies":{"next":"1"},"devDependencies":{"typescript":"1"}}\n')
    fs.writeFileSync(path.join(root, "src", "index.ts"), "export function start() { return 1 }\n")
    fs.writeFileSync(path.join(root, "src", "app.ts"), "export const app = true\n")
    fs.writeFileSync(path.join(root, "src", "app.test.ts"), "import { app } from './app'\n")
    fs.mkdirSync(path.join(root, "src", "api"), { recursive: true })
    fs.writeFileSync(path.join(root, "src", "api", "users.ts"), "export const users = []\n")
    fs.writeFileSync(path.join(root, "schema.graphql"), "type Query { ok: Boolean }\n")
    fs.writeFileSync(path.join(root, "Dockerfile"), "FROM scratch\n")
    const stats = await buildIndex({ root, db: opened.db, config: defaultConfig(), full: true })
    const dna = projectDna(opened.db, stats.projectId, root)
    expect(dna.languages[0]?.language).toBe("typescript")
    expect(dna.entryPoints).toContain("src/index.ts")
    expect(dna.topSymbols.some((symbol) => symbol.name === "start")).toBe(true)
    expect(dna.testFiles).toContain("src/app.test.ts")
    expect(dna.configFiles).toContain("package.json")
    expect(dna.frameworks.some((item) => item.name === "next")).toBe(true)
    expect(dna.buildTools.some((item) => item.name === "typescript")).toBe(true)
    expect(dna.apiSurfaces).toContain("src/api/users.ts")
    expect(dna.schemaFiles).toContain("schema.graphql")
    expect(dna.deployFiles).toContain("Dockerfile")
    expect(dna.boundaries).toContain("src")
  })
})
