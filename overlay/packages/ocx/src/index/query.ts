import path from "node:path"
import type { Database } from "bun:sqlite"
import { OcxError } from "../util/errors.js"
import { getProject, latestProject, type ProjectRow } from "./store.js"
import { projectDna, type ProjectDna } from "./dna.js"

export function resolveProject(db: Database, root?: string): ProjectRow {
  const project = root ? getProject(db, root) : latestProject(db)
  if (!project) {
    throw new OcxError(
      "index-missing",
      root ? `no index for ${path.resolve(root)}; run "ocx index build"` : 'no project index found; run "ocx index build"',
      3,
    )
  }
  return project
}

function tokens(query: string) {
  const parts = query
    .replace(/["'()*:^~-]/g, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .slice(0, 16)
  return parts
}

export type SearchHit = { path: string; snippet: string; rank: number }

export function searchFiles(db: Database, projectId: string, query: string, limit = 20): SearchHit[] {
  const parts = tokens(query)
  if (parts.length === 0) throw new OcxError("query-empty", "search query is empty", 2)
  const match = parts.map((part) => `"${part}"`).join(" ")
  return db
    .query(
      `SELECT path, snippet(file_fts, 2, '[', ']', '...', 12) AS snippet, bm25(file_fts) AS rank
       FROM file_fts WHERE file_fts MATCH ? AND project_id = ? ORDER BY rank LIMIT ?`,
    )
    .all(match, projectId, limit) as SearchHit[]
}

export type SymbolHit = { name: string; kind: string; path: string; line: number; exported: number; rank: number }

export function searchSymbols(db: Database, projectId: string, query: string, limit = 20): SymbolHit[] {
  const parts = tokens(query)
  if (parts.length === 0) throw new OcxError("query-empty", "symbol query is empty", 2)
  const match = parts.map((part) => `"${part}"*`).join(" ")
  return db
    .query(
      `SELECT s.name, s.kind, f.path, s.line, s.exported, bm25(symbol_fts) AS rank
       FROM symbol_fts JOIN symbols s ON s.name = symbol_fts.name AND s.project_id = symbol_fts.project_id
       JOIN files f ON f.id = s.file_id AND f.path = symbol_fts.path
       WHERE symbol_fts MATCH ? AND symbol_fts.project_id = ? ORDER BY rank LIMIT ?`,
    )
    .all(match, projectId, limit) as SymbolHit[]
}

export type DependencyReport = {
  file: string
  imports: { specifier: string; resolved: string | null; line: number; kind: string }[]
  importedBy: string[]
}

export function dependencies(db: Database, projectId: string, file: string): DependencyReport {
  const row = db.query("SELECT id, path FROM files WHERE project_id = ? AND path = ?").get(projectId, normalize(file)) as
    | { id: number; path: string }
    | null
  if (!row) throw new OcxError("file-not-indexed", `${file} is not in the index`, 3)
  const imports = db
    .query("SELECT specifier, resolved_path AS resolved, line, kind FROM imports WHERE project_id = ? AND from_file_id = ? ORDER BY line")
    .all(projectId, row.id) as DependencyReport["imports"]
  const importedBy = (
    db
      .query(
        `SELECT DISTINCT f.path FROM imports i JOIN files f ON f.id = i.from_file_id
         WHERE i.project_id = ? AND i.resolved_path = ? ORDER BY f.path`,
      )
      .all(projectId, row.path) as { path: string }[]
  ).map((item) => item.path)
  return { file: row.path, imports, importedBy }
}

export type ImpactReport = {
  file: string
  directImporters: string[]
  referencedSymbols: { name: string; hits: number; firstLine: number; files: string[] }[]
  relatedTests: string[]
  configFiles: string[]
  confidence: { directImporters: "confirmed"; referencedSymbols: "inferred"; relatedTests: "inferred" }
  limitations: string[]
}

export function impact(db: Database, projectId: string, file: string): ImpactReport {
  const dependenciesReport = dependencies(db, projectId, file)
  const row = db.query("SELECT id FROM files WHERE project_id = ? AND path = ?").get(projectId, normalize(file)) as { id: number }
  const exported = db.query("SELECT name FROM symbols WHERE file_id = ? AND exported = 1").all(row.id) as { name: string }[]
  const names = exported.map((item) => item.name)
  const referencedSymbols: ImpactReport["referencedSymbols"] = []
  for (const name of names) {
    const refs = db
      .query(
        `SELECT SUM(r.hits) AS hits, MIN(r.line) AS firstLine, GROUP_CONCAT(DISTINCT f.path) AS files
         FROM refs r JOIN files f ON f.id = r.from_file_id
         WHERE r.project_id = ? AND r.symbol_name = ? AND r.from_file_id != ?`,
      )
      .get(projectId, name, row.id) as { hits: number | null; firstLine: number | null; files: string | null } | null
    if (!refs?.hits) continue
    referencedSymbols.push({
      name,
      hits: refs.hits,
      firstLine: refs.firstLine ?? 0,
      files: refs.files ? refs.files.split(",") : [],
    })
  }
  const base = path.basename(dependenciesReport.file).replace(/\.[^.]+$/, "")
  const linkedTests = (
    db.query("SELECT test_path FROM test_links WHERE project_id = ? AND target_path = ? ORDER BY test_path LIMIT 25").all(
      projectId,
      dependenciesReport.file,
    ) as { test_path: string }[]
  ).map((item) => item.test_path)
  const relatedTests = linkedTests.length > 0
    ? linkedTests
    : (
        db
          .query("SELECT path FROM files WHERE project_id = ? AND (path LIKE ? OR path LIKE ?) ORDER BY path LIMIT 25")
          .all(projectId, `%${base}.test.%`, `%${base}.spec.%`) as { path: string }[]
      ).map((item) => item.path)
  const configFiles = (
    db
      .query(
        `SELECT path FROM files WHERE project_id = ? AND (
          path IN ('package.json','tsconfig.json','pyproject.toml','Cargo.toml','go.mod','pom.xml','build.gradle','build.gradle.kts','.ocx/config.jsonc','opencode.json','opencode.jsonc')
          OR path LIKE '%.config.%'
        ) ORDER BY path LIMIT 25`,
      )
      .all(projectId) as { path: string }[]
  ).map((item) => item.path)
  return {
    file: dependenciesReport.file,
    directImporters: dependenciesReport.importedBy,
    referencedSymbols: referencedSymbols.toSorted((a, b) => b.hits - a.hits).slice(0, 25),
    relatedTests,
    configFiles,
    confidence: { directImporters: "confirmed", referencedSymbols: "inferred", relatedTests: "inferred" },
    limitations: [
      "Direct importers come from resolved relative imports. Packages resolved by a bundler or runtime are not confirmed.",
      "Referenced symbols come from lexical identifier matches, not type inference. Same-named symbols in different scopes are indistinguishable.",
      "Related tests are selected by file-name convention, not by coverage.",
      "Dynamic imports, reflection, generated code and non-relative module resolution can be missed.",
    ],
  }
}

export type FileExplanation = {
  file: string
  language: string
  size: number
  symbols: { name: string; kind: string; line: number; exported: boolean }[]
  imports: DependencyReport["imports"]
  importedBy: string[]
}

export function explain(db: Database, projectId: string, file: string): FileExplanation {
  const normalized = normalize(file)
  const row = db.query("SELECT id, path, language, size FROM files WHERE project_id = ? AND path = ?").get(projectId, normalized) as
    | { id: number; path: string; language: string; size: number }
    | null
  if (!row) throw new OcxError("file-not-indexed", `${file} is not in the index`, 3)
  const symbols = db.query("SELECT name, kind, line, exported FROM symbols WHERE file_id = ? ORDER BY line").all(row.id) as FileExplanation["symbols"]
  return {
    file: row.path,
    language: row.language,
    size: row.size,
    symbols: symbols.map((symbol) => ({ ...symbol, exported: Boolean(symbol.exported) })),
    imports: dependencies(db, projectId, normalized).imports,
    importedBy: dependencies(db, projectId, normalized).importedBy,
  }
}

export type IndexStatus = {
  project: ProjectRow
  files: number
  symbols: number
  imports: number
  refs: number
  builtAt: number | null
  durationMs: number | null
  languages: { language: string; files: number }[]
  dna: ProjectDna
}

export function indexStatus(db: Database, projectId: string): IndexStatus {
  const project = db.query("SELECT id, root FROM projects WHERE id = ?").get(projectId) as ProjectRow | null
  if (!project) throw new OcxError("index-missing", "project is not indexed", 3)
  const count = (table: string) =>
    (db.query(`SELECT COUNT(*) AS count FROM ${table} WHERE project_id = ?`).get(projectId) as { count: number }).count
  const meta = db.query("SELECT built_at AS builtAt, duration_ms AS durationMs FROM index_meta WHERE project_id = ?").get(projectId) as
    | { builtAt: number; durationMs: number }
    | null
  const languages = db
    .query("SELECT language, COUNT(*) AS files FROM files WHERE project_id = ? GROUP BY language ORDER BY files DESC")
    .all(projectId) as { language: string; files: number }[]
  return {
    project,
    files: count("files"),
    symbols: count("symbols"),
    imports: count("imports"),
    refs: count("refs"),
    builtAt: meta?.builtAt ?? null,
    durationMs: meta?.durationMs ?? null,
    languages,
    dna: projectDna(db, projectId, project.root),
  }
}

function normalize(file: string) {
  return file.replaceAll("\\", "/").replace(/^\.\//, "")
}
