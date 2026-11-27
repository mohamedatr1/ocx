import { describe, expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { contextFromDatabases } from "../src/plugin/ocx-context.js"
import crypto from "node:crypto"

describe("OCX workspace context retrieval", () => {
  test("retrieves indexed files and symbols with stable cache keys", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-core-context-"))
    const dbFile = path.join(dir, "index.db")
    const db = new Database(dbFile, { create: true })
    db.run("CREATE TABLE files (id INTEGER PRIMARY KEY, path TEXT)")
    db.run("CREATE VIRTUAL TABLE file_fts USING fts5(project_id UNINDEXED, path UNINDEXED, content)")
    db.run("CREATE VIRTUAL TABLE symbol_fts USING fts5(project_id UNINDEXED, name, kind UNINDEXED, path UNINDEXED)")
    const project = "proj_" + crypto.createHash("sha256").update(path.resolve(process.cwd())).digest("hex").slice(0, 24)
    db.run("INSERT INTO file_fts (project_id, path, content) VALUES (?, ?, ?)", [project, "src/auth.ts", "validateUser login token"])
    db.run("INSERT INTO symbol_fts (project_id, name, kind, path) VALUES (?, ?, ?, ?)", [project, "validateUser", "function", "src/auth.ts"])
    db.close()
    try {
      const first = contextFromDatabases({ indexDb: dbFile, root: process.cwd(), query: "validateUser auth" })
      expect(first?.text).toContain("src/auth.ts")
      expect(first?.references).toContain("src/auth.ts")
      expect(first?.estimatedTokens).toBeGreaterThan(0)
      const second = contextFromDatabases({ indexDb: dbFile, root: process.cwd(), query: "validateUser auth" })
      expect(second?.cacheKey).toBe(first?.cacheKey)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("returns no context when the index is absent", () => {
    expect(contextFromDatabases({ indexDb: path.join(os.tmpdir(), "missing-ocx-index.db"), root: process.cwd(), query: "anything" })).toBeNull()
  })
})
