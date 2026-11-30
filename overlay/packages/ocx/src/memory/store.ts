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
  {
    version: 2,
    name: "memory-proposals",
    statements: [
      `CREATE TABLE memory_proposals (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        files_json TEXT NOT NULL DEFAULT '[]',
        commit_hash TEXT,
        source TEXT NOT NULL,
        confidence REAL NOT NULL,
        evidence TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'proposed',
        created_at INTEGER NOT NULL,
        reviewed_at INTEGER,
        review_note TEXT
      )`,
      `CREATE INDEX memory_proposals_project_status ON memory_proposals(project_id, status, created_at DESC)`,
    ],
  },
  {
    version: 3,
    name: "memory-revalidations",
    statements: [
      `CREATE TABLE memory_revalidations (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
        status TEXT NOT NULL,
        reason TEXT NOT NULL,
        evidence TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
      )`,
      `CREATE INDEX memory_revalidations_memory ON memory_revalidations(project_id, memory_id, created_at DESC)`,
    ],
  },
  {
    version: 4,
    name: "proposal-expiry-and-compare",
    statements: [
      `ALTER TABLE memory_proposals ADD COLUMN expires_at INTEGER`,
      `CREATE INDEX memory_proposals_review ON memory_proposals(project_id, status, expires_at)`,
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
  params.push(Date.now(), options.limit ?? 20)
  const rows = db
    .query(
      `SELECT ${COLUMNS.split(", ").map((column) => `m.${column}`).join(", ")}, bm25(memories_fts) AS rank
       FROM memories_fts JOIN memories m ON m.id = memories_fts.memory_id
       WHERE memories_fts MATCH ? AND memories_fts.project_id = ?${category}
         AND (m.expires_at IS NULL OR m.expires_at > ?)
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
    db.run("DELETE FROM memory_revalidations WHERE project_id = ? AND memory_id = ?", [projectId, id])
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
      db.run("DELETE FROM memory_revalidations WHERE project_id = ? AND memory_id = ?", [projectId, row.id])
      db.run("DELETE FROM memories_fts WHERE project_id = ? AND memory_id = ?", [projectId, row.id])
      db.run("DELETE FROM memories WHERE project_id = ? AND id = ?", [projectId, row.id])
    }
  })()
  return rows.length
}

export function exportMemories(db: Database, projectId: string) {
  const revalidations = (db.query("SELECT * FROM memory_revalidations WHERE project_id = ? ORDER BY created_at DESC").all(projectId) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    memoryId: String(row.memory_id),
    status: String(row.status),
    reason: String(row.reason),
    evidence: String(row.evidence ?? ""),
    createdAt: Number(row.created_at),
  }))
  return {
    format: "ocx-memory-export",
    version: 2,
    exportedAt: new Date().toISOString(),
    projectId,
    memories: listMemories(db, projectId, { limit: 100_000 }),
    proposals: listProposals(db, projectId),
    revalidations,
  }
}

export type ImportResult = { imported: number; skipped: number }

export function importMemories(db: Database, projectId: string, payload: unknown): ImportResult {
  if (typeof payload !== "object" || payload === null) throw new OcxError("memory-import", "import must be a JSON object", 2)
  const root = payload as { format?: unknown; version?: unknown; memories?: unknown }
  if (root.format !== "ocx-memory-export" || (root.version !== 1 && root.version !== 2) || !Array.isArray(root.memories)) {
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

export type StaleMemory = {
  readonly id: string
  readonly title: string
  readonly files: readonly string[]
}

/** Identifies memories whose referenced files changed; the caller reviews/deprecates them. */
export function staleMemories(db: Database, projectId: string, changedFiles: readonly string[]): StaleMemory[] {
  const changed = new Set(changedFiles.map((file) => file.replaceAll("\\", "/")))
  return listMemories(db, projectId, { limit: 100_000 })
    .filter((memory) => memory.files.some((file) => changed.has(file.replaceAll("\\", "/"))))
    .map((memory) => ({ id: memory.id, title: memory.title, files: memory.files }))
}

export type Revalidation = {
  readonly id: string
  readonly projectId: string
  readonly memoryId: string
  readonly status: Verification
  readonly reason: string
  readonly evidence: string
  readonly createdAt: number
}

export function revalidateMemory(
  db: Database,
  projectId: string,
  id: string,
  input: { verification: Verification; reason: string; evidence?: string },
) {
  show(db, projectId, id)
  if (!["unverified", "verified", "disputed"].includes(input.verification)) throw new OcxError("memory-verification", "invalid verification status", 2)
  if (!input.reason.trim()) throw new OcxError("memory-revalidation", "a reason is required", 2)
  assertNoSecrets(input.reason + "\n" + (input.evidence ?? ""), "memory revalidation")
  const record: Revalidation = {
    id: "rv_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24),
    projectId,
    memoryId: id,
    status: input.verification,
    reason: input.reason.trim(),
    evidence: input.evidence?.trim() ?? "",
    createdAt: Date.now(),
  }
  db.transaction(() => {
    db.run("UPDATE memories SET verification = ?, updated_at = ? WHERE project_id = ? AND id = ?", [record.status, record.createdAt, projectId, id])
    db.run(
      "INSERT INTO memory_revalidations (id, project_id, memory_id, status, reason, evidence, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [record.id, projectId, id, record.status, record.reason, record.evidence, record.createdAt],
    )
  })()
  return { memory: show(db, projectId, id), revalidation: record }
}

export function revalidationHistory(db: Database, projectId: string, memoryId: string): Revalidation[] {
  show(db, projectId, memoryId)
  return (db.query("SELECT * FROM memory_revalidations WHERE project_id = ? AND memory_id = ? ORDER BY created_at DESC").all(projectId, memoryId) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    memoryId: String(row.memory_id),
    status: String(row.status) as Verification,
    reason: String(row.reason),
    evidence: String(row.evidence ?? ""),
    createdAt: Number(row.created_at),
  }))
}

export function memoryConflicts(db: Database, projectId: string) {
  return db.query(
    "SELECT category, title, GROUP_CONCAT(id) AS ids, COUNT(DISTINCT content) AS variants FROM memories WHERE project_id = ? GROUP BY category, title HAVING variants > 1 ORDER BY title",
  ).all(projectId) as { category: string; title: string; ids: string; variants: number }[]
}

export type ProposalStatus = "proposed" | "approved" | "rejected"
export type ProposalRecord = {
  id: string
  projectId: string
  category: MemoryCategory
  title: string
  content: string
  files: string[]
  commit: string | null
  source: string
  confidence: number
  evidence: string
  status: ProposalStatus
  createdAt: number
  expiresAt: number | null
  reviewedAt: number | null
  reviewNote: string | null
}

export type ProposeInput = {
  category: MemoryCategory
  title: string
  content: string
  files?: string[]
  commit?: string
  source?: string
  confidence?: number
  evidence?: string
  expiresAt?: number
}

export type ProposalEvaluation = {
  readonly proposal: ProposalRecord
  readonly decision: "approve" | "review" | "reject"
  readonly reasons: readonly string[]
  readonly duplicateOf?: string
  readonly conflictOf?: string
}

function proposalRow(row: Record<string, unknown>): ProposalRecord {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    category: String(row.category) as MemoryCategory,
    title: String(row.title),
    content: String(row.content),
    files: JSON.parse(String(row.files_json ?? "[]")) as string[],
    commit: row.commit_hash ? String(row.commit_hash) : null,
    source: String(row.source),
    confidence: Number(row.confidence),
    evidence: String(row.evidence ?? ""),
    status: String(row.status) as ProposalStatus,
    createdAt: Number(row.created_at),
    expiresAt: row.expires_at === null || row.expires_at === undefined ? null : Number(row.expires_at),
    reviewedAt: row.reviewed_at === null || row.reviewed_at === undefined ? null : Number(row.reviewed_at),
    reviewNote: row.review_note === null || row.review_note === undefined ? null : String(row.review_note),
  }
}

const PROPOSAL_COLUMNS =
  "id, project_id, category, title, content, files_json, commit_hash, source, confidence, evidence, status, created_at, reviewed_at, review_note, expires_at"

export function proposeMemory(db: Database, projectId: string, input: ProposeInput) {
  if (!MEMORY_CATEGORIES.includes(input.category)) throw new OcxError("memory-category", `unknown category: ${input.category}`, 2)
  if (!input.title.trim()) throw new OcxError("memory-title", "title is required", 2)
  if (!input.content.trim()) throw new OcxError("memory-content", "content is required", 2)
  assertNoSecrets(input.title + "\n" + input.content + "\n" + (input.evidence ?? ""), "memory proposal")
  const id = "prop_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24)
  const now = Date.now()
  db.run(
    `INSERT INTO memory_proposals (id, project_id, category, title, content, files_json, commit_hash, source, confidence, evidence, status, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'proposed', ?, ?)`,
    [
      id,
      projectId,
      input.category,
      input.title.trim(),
      input.content.trim(),
      JSON.stringify((input.files ?? []).map((file) => file.replaceAll("\\", "/"))),
      input.commit ?? null,
      input.source ?? "proposal",
      Math.max(0, Math.min(1, input.confidence ?? 0.5)),
      input.evidence?.trim() ?? "",
      now,
      input.expiresAt ?? null,
    ],
  )
  return showProposal(db, projectId, id)
}

export function listProposals(db: Database, projectId: string, status?: ProposalStatus) {
  const rows = status
    ? db.query(`SELECT ${PROPOSAL_COLUMNS} FROM memory_proposals WHERE project_id = ? AND status = ? ORDER BY created_at DESC`).all(projectId, status)
    : db.query(`SELECT ${PROPOSAL_COLUMNS} FROM memory_proposals WHERE project_id = ? ORDER BY created_at DESC`).all(projectId)
  return (rows as Record<string, unknown>[]).map(proposalRow)
}

export function showProposal(db: Database, projectId: string, id: string) {
  const row = db.query(`SELECT ${PROPOSAL_COLUMNS} FROM memory_proposals WHERE project_id = ? AND id = ?`).get(projectId, id) as Record<string, unknown> | null
  if (!row) throw new OcxError("memory-proposal-not-found", `memory proposal not found in this project: ${id}`, 3)
  return proposalRow(row)
}

export function evaluateProposal(db: Database, projectId: string, id: string): ProposalEvaluation {
  const proposal = showProposal(db, projectId, id)
  const exact = db
    .query("SELECT id FROM memories WHERE project_id = ? AND title = ? AND content = ? LIMIT 1")
    .get(projectId, proposal.title, proposal.content) as { id: string } | null
  if (exact) return { proposal, decision: "reject", reasons: ["an identical memory already exists"], duplicateOf: exact.id }
  const similar = db
    .query("SELECT id FROM memories WHERE project_id = ? AND (title LIKE ? OR content LIKE ?) LIMIT 1")
    .get(projectId, `%${proposal.title.slice(0, 80)}%`, `%${proposal.content.slice(0, 80)}%`) as { id: string } | null
  const conflict = db
    .query("SELECT id FROM memories WHERE project_id = ? AND category = ? AND title = ? AND content != ? LIMIT 1")
    .get(projectId, proposal.category, proposal.title, proposal.content) as { id: string } | null
  const reasons: string[] = []
  if (similar) reasons.push(`similar memory exists: ${similar.id}`)
  if (conflict) reasons.push(`conflicting memory with the same title exists: ${conflict.id}`)
  if (proposal.confidence < 0.5) reasons.push("confidence below 0.5")
  if (!proposal.evidence.trim()) reasons.push("no explicit evidence supplied")
  if (proposal.expiresAt !== null && proposal.expiresAt < Date.now()) reasons.push("proposal has expired")
  if (similar || conflict || proposal.confidence < 0.5 || !proposal.evidence.trim() || (proposal.expiresAt !== null && proposal.expiresAt < Date.now())) {
    return {
      proposal,
      decision: "review",
      reasons,
      ...(similar ? { duplicateOf: similar.id } : {}),
      ...(conflict ? { conflictOf: conflict.id } : {}),
    }
  }
  return { proposal, decision: "approve", reasons: ["no exact duplicate", "confidence and evidence satisfy review policy"] }
}

export type ProposalComparisonCandidate = {
  readonly id: string
  readonly title: string
  readonly status: string
  readonly similarity: number
}

export type ProposalComparison = {
  readonly proposal: ProposalRecord
  readonly memories: readonly ProposalComparisonCandidate[]
  readonly proposals: readonly ProposalComparisonCandidate[]
  readonly recommendation: "apply" | "merge" | "reject"
  readonly reasons: readonly string[]
}

function comparisonTokens(value: string) {
  return new Set(value.toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter((token) => token.length > 2))
}

function similarity(left: string, right: string) {
  const a = comparisonTokens(left)
  const b = comparisonTokens(right)
  if (a.size === 0 || b.size === 0) return 0
  let shared = 0
  for (const token of a) if (b.has(token)) shared++
  return shared / new Set([...a, ...b]).size
}

/** Read-only comparison used before approval; it never mutates memory. */
export function compareProposal(db: Database, projectId: string, id: string): ProposalComparison {
  const proposal = showProposal(db, projectId, id)
  const memories = listMemories(db, projectId, { limit: 100_000 })
    .map((memory) => ({ id: memory.id, title: memory.title, status: memory.verification, similarity: similarity(proposal.title + " " + proposal.content, memory.title + " " + memory.content) }))
    .filter((candidate) => candidate.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5)
  const proposals = listProposals(db, projectId)
    .filter((candidate) => candidate.id !== proposal.id)
    .map((candidate) => ({ id: candidate.id, title: candidate.title, status: candidate.status, similarity: similarity(proposal.title + " " + proposal.content, candidate.title + " " + candidate.content) }))
    .filter((candidate) => candidate.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5)
  const exact = memories.find((candidate) => candidate.similarity === 1)
  const close = memories.find((candidate) => candidate.similarity >= 0.8)
  const competing = proposals.find((candidate) => candidate.status === "proposed" && candidate.similarity >= 0.8)
  const reasons: string[] = []
  if (exact) reasons.push(`duplicates memory ${exact.id}`)
  if (close) reasons.push(`overlaps memory ${close.id}`)
  if (competing) reasons.push(`overlaps proposed ${competing.id}`)
  const recommendation = exact ? "reject" : close || competing ? "merge" : "apply"
  return { proposal, memories, proposals, recommendation, reasons }
}

export function approveProposal(db: Database, projectId: string, id: string, note?: string) {
  const evaluation = evaluateProposal(db, projectId, id)
  if (evaluation.decision === "reject") throw new OcxError("memory-proposal-rejected", "proposal duplicates an existing memory", 4)
  const proposal = evaluation.proposal
  const record = remember(db, projectId, {
    category: proposal.category,
    title: proposal.title,
    content: proposal.content,
    files: proposal.files,
    commit: proposal.commit ?? undefined,
    source: `proposal:${proposal.id}`,
    verification: "verified",
    confidence: proposal.confidence,
    expiresAt: proposal.expiresAt ?? undefined,
  })
  db.run("UPDATE memory_proposals SET status = 'approved', reviewed_at = ?, review_note = ? WHERE project_id = ? AND id = ?", [
    Date.now(),
    note ?? evaluation.reasons.join("; "),
    projectId,
    id,
  ])
  return { proposal: showProposal(db, projectId, id), memory: record, evaluation }
}

export function rejectProposal(db: Database, projectId: string, id: string, note?: string) {
  showProposal(db, projectId, id)
  db.run("UPDATE memory_proposals SET status = 'rejected', reviewed_at = ?, review_note = ? WHERE project_id = ? AND id = ?", [
    Date.now(),
    note ?? "rejected by owner",
    projectId,
    id,
  ])
  return showProposal(db, projectId, id)
}
