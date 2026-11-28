import { describe, expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { contextCacheStats, contextFromDatabases } from "../src/plugin/ocx-context.js"
import crypto from "node:crypto"

describe("OCX workspace context retrieval", () => {
  test("retrieves indexed files and symbols with stable cache keys", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-core-context-"))
    const dbFile = path.join(dir, "index.db")
    const db = new Database(dbFile, { create: true })
    db.run("CREATE TABLE projects (id TEXT PRIMARY KEY, root TEXT NOT NULL)")
    db.run("CREATE TABLE files (id INTEGER PRIMARY KEY, project_id TEXT, path TEXT)")
    db.run("CREATE TABLE symbols (id INTEGER PRIMARY KEY, project_id TEXT, file_id INTEGER, name TEXT, kind TEXT, line INTEGER)")
    db.run("CREATE VIRTUAL TABLE file_fts USING fts5(project_id UNINDEXED, path UNINDEXED, content)")
    db.run("CREATE VIRTUAL TABLE symbol_fts USING fts5(project_id UNINDEXED, name, kind UNINDEXED, path UNINDEXED)")
    const project = "proj_" + crypto.createHash("sha256").update(path.resolve(process.cwd())).digest("hex").slice(0, 24)
    db.run("INSERT INTO projects (id, root) VALUES (?, ?)", [project, path.resolve(process.cwd())])
    db.run("INSERT INTO files (id, project_id, path) VALUES (?, ?, ?)", [1, project, "src/auth.ts"])
    db.run("INSERT INTO symbols (id, project_id, file_id, name, kind, line) VALUES (?, ?, ?, ?, ?, ?)", [1, project, 1, "validateUser", "function", 12])
    db.run("INSERT INTO file_fts (project_id, path, content) VALUES (?, ?, ?)", [project, "src/auth.ts", "validateUser login token"])
    db.run("INSERT INTO symbol_fts (project_id, name, kind, path) VALUES (?, ?, ?, ?)", [project, "validateUser", "function", "src/auth.ts"])
    db.run("INSERT INTO file_fts (project_id, path, content) VALUES (?, ?, ?)", [project, "src/auth.ts", "validateUser login token"])
    db.close()
    try {
      const first = contextFromDatabases({ indexDb: dbFile, root: process.cwd(), query: "validateUser auth" })
      expect(first?.text).toContain("src/auth.ts")
      expect(first?.references).toContain("src/auth.ts")
      expect(first?.references).toContain("src/auth.ts:12")
      expect(first?.estimatedTokens).toBeGreaterThan(0)
      const second = contextFromDatabases({ indexDb: dbFile, root: process.cwd(), query: "validateUser auth" })
      expect(second?.cacheKey).toBe(first?.cacheKey)
      expect(second?.cacheHit).toBe(true)
      expect(contextCacheStats().hits).toBeGreaterThan(0)
      // Duplicate FTS rows must not multiply the same evidence. Use a distinct
      // query so this assertion is not answered from the cache above.
      const duplicate = contextFromDatabases({ indexDb: dbFile, root: process.cwd(), query: "validateUser login" })
      expect((duplicate?.text.match(/\[file\] src\/auth\.ts/g) ?? []).length).toBe(1)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("resolves a session in a project subdirectory to the git-root project", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-core-context-subdir-"))
    const dbFile = path.join(dir, "index.db")
    const db = new Database(dbFile, { create: true })
    db.run("CREATE TABLE projects (id TEXT PRIMARY KEY, root TEXT NOT NULL)")
    db.run("CREATE TABLE files (id INTEGER PRIMARY KEY, project_id TEXT, path TEXT)")
    db.run("CREATE TABLE symbols (id INTEGER PRIMARY KEY, project_id TEXT, file_id INTEGER, name TEXT, kind TEXT, line INTEGER)")
    db.run("CREATE VIRTUAL TABLE file_fts USING fts5(project_id UNINDEXED, path UNINDEXED, content)")
    db.run("CREATE VIRTUAL TABLE symbol_fts USING fts5(project_id UNINDEXED, name, kind UNINDEXED, path UNINDEXED)")
    const project = "proj_test_subdir"
    db.run("INSERT INTO projects (id, root) VALUES (?, ?)", [project, dir])
    db.run("INSERT INTO files (id, project_id, path) VALUES (?, ?, ?)", [1, project, "src/app.ts"])
    db.run("INSERT INTO symbols (id, project_id, file_id, name, kind, line) VALUES (?, ?, ?, ?, ?, ?)", [1, project, 1, "app", "function", 3])
    db.run("INSERT INTO file_fts (project_id, path, content) VALUES (?, ?, ?)", [project, "src/app.ts", "app entry"])
    db.run("INSERT INTO symbol_fts (project_id, name, kind, path) VALUES (?, ?, ?, ?)", [project, "app", "function", "src/app.ts"])
    db.close()
    try {
      const result = contextFromDatabases({ indexDb: dbFile, root: path.join(dir, "src"), query: "app" })
      expect(result?.references).toContain("src/app.ts")
      expect(result?.references).toContain("src/app.ts:3")
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  })

  test("returns no context when the index is absent", () => {
    expect(contextFromDatabases({ indexDb: path.join(os.tmpdir(), "missing-ocx-index.db"), root: process.cwd(), query: "anything" })).toBeNull()
  })
})
