/**
 * OpenCode compatibility adapter for OCX project evidence.
 *
 * This is intentionally the only place the core hook knows about OCX SQLite
 * schema/version and project-key normalization. OCX domain contracts live in
 * `@opencode/ocx/ports`; this adapter bridges the pinned upstream hook to the
 * local project store until a hosted OCX API can be injected.
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { Database } from "bun:sqlite"

export type ProjectEvidence = {
  readonly files: readonly { path: string; snippet: string }[]
  readonly symbols: readonly { name: string; kind: string; path: string; line: number }[]
  readonly memories: readonly { title: string; content: string }[]
}

function projectID(root: string) {
  return "proj_" + crypto.createHash("sha256").update(path.resolve(root)).digest("hex").slice(0, 24)
}

export function projectFor(db: Database, root: string) {
  const absolute = path.resolve(root)
  try {
    const rows = db.query("SELECT id, root FROM projects").all() as { id: string; root: string }[]
    let best: { id: string; root: string } | undefined
    for (const row of rows) {
      const base = path.resolve(row.root)
      const relative = path.relative(base, absolute)
      if (relative === "" || (!relative.startsWith(".." + path.sep) && !path.isAbsolute(relative))) {
        if (!best || base.length > path.resolve(best.root).length) best = row
      }
    }
    if (best) return best.id
  } catch {
    // Older/partial stores may not have a projects table.
  }
  return projectID(root)
}

export function dbMtime(file: string) {
  let latest = 0
  for (const candidate of [file, `${file}-wal`, `${file}-shm`, `${file}-journal`]) {
    try { latest = Math.max(latest, fs.statSync(candidate).mtimeMs) } catch {}
  }
  return latest
}

export function queryTerms(query: string) {
  return [...new Set(query.toLowerCase().match(/[a-z0-9_./-]{3,}/g) ?? [])].slice(0, 8)
}

export function readProjectEvidence(input: {
  indexDb?: string
  memoryDb?: string
  root: string
  terms: readonly string[]
}): ProjectEvidence {
  const files: { path: string; snippet: string }[] = []
  const symbols: { name: string; kind: string; path: string; line: number }[] = []
  const memories: { title: string; content: string }[] = []
  const match = input.terms.map((term) => `"${term.replaceAll('"', "")}"*`).join(" OR ")
  if (input.indexDb && fs.existsSync(input.indexDb)) {
    try {
      const db = new Database(input.indexDb, { readonly: true })
      try {
        const projectId = projectFor(db, input.root)
        files.push(...(db.query("SELECT path, snippet(file_fts, 2, '[', ']', '…', 10) AS snippet FROM file_fts WHERE file_fts MATCH ? AND project_id = ? ORDER BY bm25(file_fts) LIMIT 6").all(match, projectId) as typeof files))
        symbols.push(...(db.query("SELECT s.name, s.kind, f.path, s.line FROM (SELECT name, kind, path FROM symbol_fts WHERE symbol_fts MATCH ? AND project_id = ? ORDER BY bm25(symbol_fts) LIMIT 8) AS hits JOIN files f ON f.project_id = ? AND f.path = hits.path JOIN symbols s ON s.project_id = ? AND s.file_id = f.id AND s.name = hits.name").all(match, projectId, projectId, projectId) as typeof symbols))
      } finally { db.close() }
    } catch (error) {
      console.warn("[ocx] context index retrieval failed:", error instanceof Error ? error.message : "unknown error")
    }
  }
  if (input.memoryDb && fs.existsSync(input.memoryDb)) {
    try {
      const db = new Database(input.memoryDb, { readonly: true })
      try {
        const projectId = projectFor(db, input.root)
        memories.push(...(db.query("SELECT m.title, m.content FROM memories_fts f JOIN memories m ON m.id = f.memory_id WHERE memories_fts MATCH ? AND f.project_id = ? ORDER BY bm25(memories_fts) LIMIT 4").all(match, projectId) as typeof memories))
      } finally { db.close() }
    } catch (error) {
      console.warn("[ocx] context memory retrieval failed:", error instanceof Error ? error.message : "unknown error")
    }
  }
  return { files, symbols, memories }
}
