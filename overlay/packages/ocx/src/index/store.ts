import path from "node:path"
import type { Database } from "bun:sqlite"
import { openDatabase, type Migration } from "../storage/db.js"
import { sha256 } from "../util/fs.js"
import type { OcxPaths } from "../paths.js"

export const INDEX_MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: "initial-index",
    statements: [
      `CREATE TABLE projects (
        id TEXT PRIMARY KEY,
        root TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        path TEXT NOT NULL,
        language TEXT NOT NULL,
        size INTEGER NOT NULL,
        mtime_ms INTEGER NOT NULL,
        hash TEXT NOT NULL,
        indexed_at INTEGER NOT NULL,
        UNIQUE(project_id, path)
      )`,
      `CREATE INDEX files_project_path ON files(project_id, path)`,
      `CREATE TABLE symbols (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        line INTEGER NOT NULL,
        exported INTEGER NOT NULL,
        confidence TEXT NOT NULL
      )`,
      `CREATE INDEX symbols_project_name ON symbols(project_id, name)`,
      `CREATE INDEX symbols_file ON symbols(file_id)`,
      `CREATE TABLE imports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        from_file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        specifier TEXT NOT NULL,
        resolved_path TEXT,
        line INTEGER NOT NULL,
        kind TEXT NOT NULL
      )`,
      `CREATE INDEX imports_project_from ON imports(project_id, from_file_id)`,
      `CREATE INDEX imports_project_resolved ON imports(project_id, resolved_path)`,
      `CREATE TABLE refs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        from_file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        symbol_name TEXT NOT NULL,
        line INTEGER NOT NULL,
        hits INTEGER NOT NULL
      )`,
      `CREATE INDEX refs_project_symbol ON refs(project_id, symbol_name)`,
      `CREATE INDEX refs_file ON refs(from_file_id)`,
      `CREATE TABLE index_meta (
        project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
        built_at INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        file_count INTEGER NOT NULL,
        symbol_count INTEGER NOT NULL
      )`,
      `CREATE VIRTUAL TABLE file_fts USING fts5(project_id UNINDEXED, path UNINDEXED, content, tokenize='unicode61')`,
      `CREATE VIRTUAL TABLE symbol_fts USING fts5(project_id UNINDEXED, name, kind UNINDEXED, path UNINDEXED, tokenize='unicode61')`,
    ],
  },
  {
    version: 2,
    name: "calls-and-tests",
    statements: [
      `CREATE TABLE call_edges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        from_file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        callee_name TEXT NOT NULL,
        line INTEGER NOT NULL,
        confidence TEXT NOT NULL
      )`,
      `CREATE INDEX call_edges_project_callee ON call_edges(project_id, callee_name)`,
      `CREATE INDEX call_edges_file ON call_edges(from_file_id)`,
      `CREATE TABLE test_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        test_path TEXT NOT NULL,
        target_path TEXT NOT NULL,
        UNIQUE(project_id, test_path, target_path)
      )`,
      `CREATE INDEX test_links_project_target ON test_links(project_id, target_path)`,
    ],
  },
]

export function openIndex(paths: OcxPaths) {
  return openDatabase(paths.indexDb, INDEX_MIGRATIONS, paths.backups)
}

export function projectKey(root: string) {
  return "proj_" + sha256(path.resolve(root)).slice(0, 24)
}

export function ensureProject(db: Database, root: string) {
  const resolved = path.resolve(root)
  const id = projectKey(resolved)
  const now = Date.now()
  db.run(
    "INSERT INTO projects (id, root, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at",
    [id, resolved, now, now],
  )
  return { id, root: resolved }
}

export type ProjectRow = { id: string; root: string }

export function getProject(db: Database, root: string): ProjectRow | undefined {
  const row = db.query("SELECT id, root FROM projects WHERE root = ?").get(path.resolve(root)) as ProjectRow | null
  return row ?? undefined
}

export function latestProject(db: Database): ProjectRow | undefined {
  const row = db
    .query("SELECT p.id, p.root FROM projects p LEFT JOIN index_meta m ON m.project_id = p.id ORDER BY m.built_at DESC NULLS LAST, p.updated_at DESC LIMIT 1")
    .get() as ProjectRow | null
  return row ?? undefined
}

export function clearProject(db: Database, projectId: string) {
  db.transaction(() => {
    db.run("DELETE FROM file_fts WHERE project_id = ?", [projectId])
    db.run("DELETE FROM symbol_fts WHERE project_id = ?", [projectId])
    db.run("DELETE FROM files WHERE project_id = ?", [projectId])
    db.run("DELETE FROM index_meta WHERE project_id = ?", [projectId])
    db.run("DELETE FROM projects WHERE id = ?", [projectId])
  })()
}

export function listProjects(db: Database) {
  return db
    .query(
      `SELECT p.id, p.root, p.updated_at AS updatedAt, m.file_count AS fileCount, m.symbol_count AS symbolCount, m.built_at AS builtAt
       FROM projects p LEFT JOIN index_meta m ON m.project_id = p.id ORDER BY p.updated_at DESC`,
    )
    .all() as { id: string; root: string; updatedAt: number; fileCount: number | null; symbolCount: number | null; builtAt: number | null }[]
}
