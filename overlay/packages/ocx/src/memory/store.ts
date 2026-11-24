import path from "node:path"
import type { Database } from "bun:sqlite"
import { assertNoSecrets } from "../security/secrets.js"
import { openDatabase, type Migration } from "../storage/db.js"
import { OcxError } from "../util/errors.js"
import { sha256 } from "../util/fs.js"
import { topLevel } from "../util/git.js"
import type { OcxPaths } from "../paths.js"
import { ensureProject } from "../index/store.js"

export const MEMORY_CATEGORIES = [
  "architecture",
  "convention",
  "constraint",
  "bug",
  "defect",
  "dependency",
  "deployment",
  "testing",
  "fact",
  "discovery",
  "other",
] as const

export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number]
export type Verification = "unverified" | "verified" | "disputed"

export const MEMORY_MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: "initial-memory",
    statements: [
      `CREATE TABLE projects (
        id TEXT PRIMARY KEY,
        root TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE memories (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        source TEXT NOT NULL,
        files_json TEXT NOT NULL DEFAULT '[]',
        commit_hash TEXT,
        verification TEXT NOT NULL,
        confidence REAL NOT NULL,
        expires_at INTEGER
      )`,
      `CREATE INDEX memories_project_created ON memories(project_id, created_at DESC)`,
      `CREATE INDEX memories_project_category ON memories(project_id, category)`,
      `CREATE VIRTUAL TABLE memories_fts USING fts5(memory_id UNINDEXED, project_id UNINDEXED, title, content, category, tokenize='unicode61')`,
    ],
  },
]

export type MemoryRecord = {
  id: string
  projectId: string
  category: MemoryCategory
  title: string
  content: string
  createdAt: number
  updatedAt: number
  source: string
  files: string[]
  commit: string | null
  verification: Verification
  confidence: number
  expiresAt: number | null
}

export function openMemory(paths: OcxPaths) {
  return openDatabase(paths.memoryDb, MEMORY_MIGRATIONS, paths.backups)
}

export async function memoryProject(db: Database, cwd: string) {
  const gitRoot = await topLevel(cwd)
  const root = gitRoot ? path.resolve(gitRoot) : path.resolve(cwd)
  return ensureProject(db, root)
}

export type RememberInput = {
  category: MemoryCategory
  title: string
  content: string
  files?: string[]
  commit?: string
  source?: string
  verification?: Verification
  confidence?: number
  expiresAt?: number
}

export function remember(db: Database, projectId: string, input: RememberInput) {
  if (!MEMORY_CATEGORIES.includes(input.category)) {
    throw new OcxError("memory-category", `unknown category: ${input.category}`, 2)
  }
  if (!input.title.trim()) throw new OcxError("memory-title", "title is required", 2)
  if (!input.content.trim()) throw new OcxError("memory-content", "content is required", 2)
  assertNoSecrets(input.title + "\n" + input.content, "memory")
  const now = Date.now()
  const id = "mem_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24)
  const files = (input.files ?? []).map((file) => file.replaceAll("\\", "/"))
  db.transaction(() => {
    db.run(
      `INSERT INTO memories (id, project_id, category, title, content, created_at, updated_at, source, files_json, commit_hash, verification, confidence, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        projectId,
        input.category,
        input.title.trim(),
        input.content.trim(),
        now,
        now,
        input.source ?? "cli",
        JSON.stringify(files),
        input.commit ?? null,
        input.verification ?? "unverified",
        Math.max(0, Math.min(1, input.confidence ?? 0.5)),
        input.expiresAt ?? null,
      ],
    )
    db.run("INSERT INTO memories_fts (memory_id, project_id, title, content, category) VALUES (?, ?, ?, ?, ?)", [
      id,
      projectId,
      input.title,
      input.content,
      input.category,
    ])
  })()
  return show(db, projectId, id) as MemoryRecord
}

function rowToRecord(row: Record<string, unknown>): MemoryRecord {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    category: String(row.category) as MemoryCategory,
    title: String(row.title),
    content: String(row.content),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    source: String(row.source),
    files: JSON.parse(String(row.files_json ?? "[]")) as string[],
    commit: row.commit_hash ? String(row.commit_hash) : null,
    verification: String(row.verification) as Verification,
    confidence: Number(row.confidence),
    expiresAt: row.expires_at === null || row.expires_at === undefined ? null : Number(row.expires_at),
  }
}

const COLUMNS =
  "id, project_id, category, title, content, created_at, updated_at, source, files_json, commit_hash, verification, confidence, expires_at"

export function listMemories(db: Database, projectId: string, options: { category?: MemoryCategory; limit?: number } = {}) {
  const limit = options.limit ?? 50
  const rows = options.category
    ? db.query(`SELECT ${COLUMNS} FROM memories WHERE project_id = ? AND category = ? ORDER BY created_at DESC LIMIT ?`).all(projectId, options.category, limit)
    : db.query(`SELECT ${COLUMNS} FROM memories WHERE project_id = ? ORDER BY created_at DESC LIMIT ?`).all(projectId, limit)
  return (rows as Record<string, unknown>[]).map(rowToRecord)
}

export function searchMemories(db: Database, projectId: string, query: string, options: { category?: MemoryCategory; limit?: number } = {}) {
  const parts = query
    .replace(/["'()*:^~-]/g, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 16)
  if (parts.length === 0) throw new OcxError("query-empty", "memory search query is empty", 2)
  const match = parts.map((part) => `"${part}"`).join(" ")
  const category = options.category ? " AND m.category = ?" : ""
  const params: (string | number)[] = [match, projectId]
  if (options.category) params.push(options.category)
  params.push(options.limit ?? 20)
  const rows = db
    .query(
      `SELECT ${COLUMNS.split(", ").map((column) => `m.${column}`).join(", ")}, bm25(memories_fts) AS rank
       FROM memories_fts JOIN memories m ON m.id = memories_fts.memory_id
       WHERE memories_fts MATCH ? AND memories_fts.project_id = ?${category}
       ORDER BY rank LIMIT ?`,
    )
    .all(...params) as Record<string, unknown>[]
  return rows.map((row) => ({ ...rowToRecord(row), rank: Number(row.rank) }))
}

export function show(db: Database, projectId: string, id: string) {
  const row = db.query(`SELECT ${COLUMNS} FROM memories WHERE project_id = ? AND id = ?`).get(projectId, id) as Record<string, unknown> | null
  if (!row) throw new OcxError("memory-not-found", `memory not found in this project: ${id}`, 3)
  return rowToRecord(row)
}

export type EditInput = {
  title?: string
  content?: string
  category?: MemoryCategory
  files?: string[]
  verification?: Verification
  confidence?: number
  expiresAt?: number | null
}

export function editMemory(db: Database, projectId: string, id: string, input: EditInput) {
  const current = show(db, projectId, id)
  const next = {
    title: input.title?.trim() || current.title,
    content: input.content?.trim() || current.content,
    category: input.category ?? current.category,
    files: input.files ? input.files.map((file) => file.replaceAll("\\", "/")) : current.files,
    verification: input.verification ?? current.verification,
    confidence: input.confidence ?? current.confidence,
    expiresAt: input.expiresAt === undefined ? current.expiresAt : input.expiresAt,
  }
  if (!MEMORY_CATEGORIES.includes(next.category)) throw new OcxError("memory-category", `unknown category: ${next.category}`, 2)
  assertNoSecrets(next.title + "\n" + next.content, "memory")
  db.transaction(() => {
    db.run(
      `UPDATE memories SET title = ?, content = ?, category = ?, files_json = ?, verification = ?, confidence = ?, expires_at = ?, updated_at = ?
       WHERE project_id = ? AND id = ?`,
      [
        next.title,
        next.content,
        next.category,
        JSON.stringify(next.files),
        next.verification,
        Math.max(0, Math.min(1, next.confidence)),
        next.expiresAt,
        Date.now(),
        projectId,
        id,
      ],
    )
    db.run("DELETE FROM memories_fts WHERE project_id = ? AND memory_id = ?", [projectId, id])
    db.run("INSERT INTO memories_fts (memory_id, project_id, title, content, category) VALUES (?, ?, ?, ?, ?)", [
      id,
      projectId,
      next.title,
      next.content,
      next.category,
    ])
  })()
  return show(db, projectId, id)
}

export function deleteMemory(db: Database, projectId: string, id: string) {
  const record = show(db, projectId, id)
  db.transaction(() => {
    db.run("DELETE FROM memories_fts WHERE project_id = ? AND memory_id = ?", [projectId, id])
    db.run("DELETE FROM memories WHERE project_id = ? AND id = ?", [projectId, id])
  })()
  return record
}

export function memoryStats(db: Database, projectId: string) {
  const total = db.query("SELECT COUNT(*) AS count FROM memories WHERE project_id = ?").get(projectId) as { count: number }
  const byCategory = db
    .query("SELECT category, COUNT(*) AS count FROM memories WHERE project_id = ? GROUP BY category ORDER BY count DESC")
    .all(projectId) as { category: string; count: number }[]
  const expired = db.query("SELECT COUNT(*) AS count FROM memories WHERE project_id = ? AND expires_at IS NOT NULL AND expires_at < ?").get(projectId, Date.now()) as { count: number }
  const size = db.query("SELECT SUM(LENGTH(content) + LENGTH(title)) AS bytes FROM memories WHERE project_id = ?").get(projectId) as { bytes: number | null }
  return { total: total.count, byCategory, expired: expired.count, bytes: size.bytes ?? 0 }
}

export function cleanMemories(db: Database, projectId: string, options: { expired?: boolean } = {}) {
  if (!options.expired) throw new OcxError("memory-clean", "choose what to clean: --expired", 2)
  const rows = db.query("SELECT id FROM memories WHERE project_id = ? AND expires_at IS NOT NULL AND expires_at < ?").all(projectId, Date.now()) as { id: string }[]
  db.transaction(() => {
    for (const row of rows) {
      db.run("DELETE FROM memories_fts WHERE project_id = ? AND memory_id = ?", [projectId, row.id])
      db.run("DELETE FROM memories WHERE project_id = ? AND id = ?", [projectId, row.id])
    }
  })()
  return rows.length
}

export function exportMemories(db: Database, projectId: string) {
  return {
    format: "ocx-memory-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    projectId,
    memories: listMemories(db, projectId, { limit: 100_000 }),
  }
}

export type ImportResult = { imported: number; skipped: number }

export function importMemories(db: Database, projectId: string, payload: unknown): ImportResult {
  if (typeof payload !== "object" || payload === null) throw new OcxError("memory-import", "import must be a JSON object", 2)
  const root = payload as { format?: unknown; version?: unknown; memories?: unknown }
  if (root.format !== "ocx-memory-export" || root.version !== 1 || !Array.isArray(root.memories)) {
    throw new OcxError("memory-import", "unsupported memory export format", 2)
  }
  const existing = new Set(
    (db.query("SELECT title, content FROM memories WHERE project_id = ?").all(projectId) as { title: string; content: string }[]).map((row) =>
      sha256(row.title + "\0" + row.content),
    ),
  )
  let imported = 0
  let skipped = 0
  for (const item of root.memories) {
    if (typeof item !== "object" || item === null) {
      skipped++
      continue
    }
    const record = item as Record<string, unknown>
    const category = String(record.category ?? "other") as MemoryCategory
    const title = String(record.title ?? "").trim()
    const content = String(record.content ?? "").trim()
    if (!title || !content || !MEMORY_CATEGORIES.includes(category)) {
      skipped++
      continue
    }
    const key = sha256(title + "\0" + content)
    if (existing.has(key)) {
      skipped++
      continue
    }
    assertNoSecrets(title + "\n" + content, "memory import")
    const now = Date.now()
    const id = "mem_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24)
    db.transaction(() => {
      db.run(
        `INSERT INTO memories (id, project_id, category, title, content, created_at, updated_at, source, files_json, commit_hash, verification, confidence, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          projectId,
          category,
          title,
          content,
          now,
          now,
          "import",
          JSON.stringify(Array.isArray(record.files) ? record.files.map(String) : []),
          record.commit ? String(record.commit) : null,
          ["unverified", "verified", "disputed"].includes(String(record.verification)) ? String(record.verification) : "unverified",
          typeof record.confidence === "number" ? Math.max(0, Math.min(1, record.confidence)) : 0.5,
          typeof record.expiresAt === "number" ? record.expiresAt : null,
        ],
      )
      db.run("INSERT INTO memories_fts (memory_id, project_id, title, content, category) VALUES (?, ?, ?, ?, ?)", [
        id,
        projectId,
        title,
        content,
        category,
      ])
    })()
    existing.add(key)
    imported++
  }
  return { imported, skipped }
}
