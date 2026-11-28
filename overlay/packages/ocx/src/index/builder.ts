import fs from "node:fs"
import path from "node:path"
import type { Database } from "bun:sqlite"
import type { OcxConfig } from "../config.js"
import { OcxError } from "../util/errors.js"
import { isInside, sha256, toPosix } from "../util/fs.js"
import { changedFiles, isGitRepo, listFiles, topLevel } from "../util/git.js"
import { createIgnore, isBinaryExtension, isSensitivePath } from "./ignore.js"
import { ensureProject, projectKey } from "./store.js"
import { detectLanguage, extractFile, resolveImport } from "./symbols.js"

export type BuildOptions = {
  readonly root: string
  readonly db: Database
  readonly config: OcxConfig
  readonly full?: boolean
  /** OCX/OpenCode private roots that must never enter project intelligence. */
  readonly privateRoots?: readonly string[]
  /** Cooperative cancellation for long scans. */
  readonly signal?: AbortSignal
  /** Refresh only these project-relative paths instead of scanning the tree. */
  readonly refresh?: readonly string[]
}

export type BuildStats = {
  readonly root: string
  readonly projectId: string
  readonly files: number
  readonly indexed: number
  readonly skipped: number
  readonly removed: number
  readonly renamed: number
  readonly symbols: number
  readonly durationMs: number
  readonly git: boolean
  readonly truncated: boolean
  readonly phasesMs: {
    readonly enumerate: number
    readonly read: number
    readonly parse: number
    readonly transaction: number
    readonly refs: number
    readonly testLinks: number
    readonly symbols: number
    readonly imports: number
    readonly calls: number
    readonly fileFts: number
    readonly optimize: number
  }
}

type FileRow = { id: number; path: string; size: number; mtime_ms: number; hash: string }

export async function buildIndex(options: BuildOptions): Promise<BuildStats> {
  const started = performance.now()
  const root = path.resolve(options.root)
  const gitRoot = await topLevel(root)
  const projectRoot = gitRoot ? path.resolve(gitRoot) : root
  const git = await isGitRepo(projectRoot)
  const project = ensureProject(options.db, projectRoot)
  const ignore = createIgnore(projectRoot, options.config.index.exclude)
  const candidates = options.refresh ? [...options.refresh] : git ? await listFiles(projectRoot) : walk(projectRoot, ignore, options.config.index.maxFiles)
  const privateRoots = (options.privateRoots ?? []).map((value) => path.resolve(value))
  const eligible = candidates.filter((file) => {
    const normalized = toPosix(file)
    const absolute = path.resolve(projectRoot, normalized)
    if (privateRoots.some((privateRoot) => isInside(privateRoot, absolute))) return false
    return !isSensitivePath(normalized) && !isBinaryExtension(normalized) && !ignore.ignores(normalized) && Boolean(detectLanguage(normalized))
  })
  const capped = eligible.slice(0, options.config.index.maxFiles)
  let truncated = eligible.length > options.config.index.maxFiles || (!git && candidates.length >= options.config.index.maxFiles * 2)
  const maxTotalBytes = 512 * 1024 * 1024
  const maxBuildBytes = options.config.index.maxBuildBytes
  let totalBytes = 0
  let parsedBytes = 0
  const enumerateMs = Math.round(performance.now() - started)

  const existing = new Map<string, FileRow>()
  for (const row of options.db.query("SELECT id, path, size, mtime_ms, hash FROM files WHERE project_id = ?").all(project.id) as FileRow[]) {
    existing.set(row.path, row)
  }

  const seen = new Set<string>()
  const allSeen = new Set<string>(options.refresh ? existing.keys() : [])
  let indexed = 0
  let skipped = 0
  let symbols = 0
  type ParsedFile = { file: string; content: string; language: string; size: number; mtime: number; hash: string; extraction: ReturnType<typeof extractFile> }
  const parsed: ParsedFile[] = []

  const read = async (file: string, known?: fs.Stats) => {
    const absolute = path.join(projectRoot, file)
    try {
      const stat = known ?? fs.lstatSync(absolute)
      if (!stat.isFile() || stat.isSymbolicLink()) {
        skipped++
        return undefined
      }
      if (stat.size > options.config.index.maxFileBytes) {
        skipped++
        return undefined
      }
      if (totalBytes + stat.size > maxTotalBytes) {
        skipped++
        truncated = true
        return undefined
      }
      totalBytes += stat.size
      const bytes = new Uint8Array(await Bun.file(absolute).arrayBuffer())
      if (bytes.subarray(0, Math.min(bytes.length, 8_192)).includes(0)) {
        skipped++
        return undefined
      }
      return { stat, content: Buffer.from(bytes).toString("utf8") }
    } catch {
      skipped++
      return undefined
    }
  }

  const readStarted = performance.now()
  let parseMs = 0
  // Bounded I/O concurrency: parsing and SQLite writes remain serialized, but
  // file reads and hash preparation no longer wait one file at a time.
  const READ_CONCURRENCY = 16
  const processFile = async (file: string) => {
    if (options.signal?.aborted) throw new Error("index build cancelled")
    const normalized = toPosix(file)
    if (seen.has(normalized)) return
    const previous = existing.get(normalized)
    const absolute = path.join(projectRoot, normalized)
    let stat: fs.Stats
    try {
      stat = fs.lstatSync(absolute)
    } catch {
      skipped++
      allSeen.delete(normalized)
      return
    }
    if (!options.refresh && !options.full && previous && previous.size === stat.size && previous.mtime_ms === Math.floor(stat.mtimeMs)) {
      seen.add(normalized)
      allSeen.add(normalized)
      return
    }
    const content = await read(normalized, stat)
    if (!content) {
      allSeen.delete(normalized)
      return
    }
    seen.add(normalized)
    allSeen.add(normalized)
    parsedBytes += content.content.length
    if (parsedBytes > maxBuildBytes) {
      throw new OcxError(
        "index-memory",
        `index build memory limit exceeded (${maxBuildBytes} bytes); reduce index.maxFiles or raise index.maxBuildBytes`,
        4,
      )
    }
    const hash = sha256(content.content)
    if (!options.refresh && !options.full && previous && previous.hash === hash) {
      options.db.run("UPDATE files SET mtime_ms = ? WHERE id = ?", [Math.floor(content.stat.mtimeMs), previous.id])
      return
    }
    // Parse changed files immediately, then retain only the extracted metadata
    // and the bounded FTS preview. Holding every source string plus every AST
    // result until the write transaction is the dominant index memory spike.
    const parseStarted = performance.now()
    const extraction = extractFile(normalized, content.content)
    parseMs += performance.now() - parseStarted
    parsed.push({
      file: normalized,
      content: content.content.length > 262_144 ? content.content.slice(0, 262_144) : content.content,
      extraction,
      language: detectLanguage(normalized) ?? "unknown",
      size: content.stat.size,
      mtime: Math.floor(content.stat.mtimeMs),
      hash,
    })
  }
  for (let offset = 0; offset < capped.length; offset += READ_CONCURRENCY) {
    await Promise.all(capped.slice(offset, offset + READ_CONCURRENCY).map(processFile))
  }

  const readMs = Math.round(performance.now() - readStarted)
  let refsMs = 0
  let testLinksMs = 0
  let symbolsMs = 0
  let importsMs = 0
  let callsMs = 0
  let fileFtsMs = 0

  // Reuse rows for renames: a new path with the same content hash as a removed path.
  const removed = truncated ? [] : [...existing.keys()].filter((file) => !allSeen.has(file))
  let renamed = 0
  const parsedByHash = new Map(parsed.map((item) => [item.hash, item]))
  const consumed = new Set<string>()
  const fileIds = new Map<string, number>()

  if (options.signal?.aborted) throw new Error("index build cancelled")
  const statements = {
    updateMtime: options.db.prepare("UPDATE files SET mtime_ms = ? WHERE id = ?"),
    deleteFileFts: options.db.prepare("DELETE FROM file_fts WHERE project_id = ? AND path = ?"),
    deleteSymbolFts: options.db.prepare("DELETE FROM symbol_fts WHERE project_id = ? AND path = ?"),
    deleteFile: options.db.prepare("DELETE FROM files WHERE id = ?"),
    insertFileFts: options.db.prepare("INSERT INTO file_fts (project_id, path, content) VALUES (?, ?, ?)"),
    insertSymbol: options.db.prepare("INSERT INTO symbols (project_id, file_id, name, kind, line, exported, confidence) VALUES (?, ?, ?, ?, ?, ?, ?)"),
    insertSymbolFts: options.db.prepare("INSERT INTO symbol_fts (project_id, name, kind, path) VALUES (?, ?, ?, ?)"),
    insertImport: options.db.prepare("INSERT INTO imports (project_id, from_file_id, specifier, resolved_path, line, kind) VALUES (?, ?, ?, ?, ?, ?)"),
    deleteRefs: options.db.prepare("DELETE FROM refs WHERE from_file_id = ?"),
    deleteCalls: options.db.prepare("DELETE FROM call_edges WHERE from_file_id = ?"),
    insertCall: options.db.prepare("INSERT INTO call_edges (project_id, from_file_id, callee_name, line, confidence) VALUES (?, ?, ?, ?, 'confirmed')"),
    insertRef: options.db.prepare("INSERT INTO refs (project_id, from_file_id, symbol_name, line, hits) VALUES (?, ?, ?, ?, ?)"),
    deleteSymbols: options.db.prepare("DELETE FROM symbols WHERE file_id = ?"),
    deleteImports: options.db.prepare("DELETE FROM imports WHERE from_file_id = ?"),
    updateFile: options.db.prepare("UPDATE files SET language = ?, size = ?, mtime_ms = ?, hash = ?, indexed_at = ? WHERE id = ?"),
  }
  const transaction = options.db.transaction(() => {
    if (options.full) {
      options.db.run("DELETE FROM file_fts WHERE project_id = ?", [project.id])
      options.db.run("DELETE FROM symbol_fts WHERE project_id = ?", [project.id])
      options.db.run("DELETE FROM files WHERE project_id = ?", [project.id])
      existing.clear()
    } else {
      for (const file of removed) {
        const row = existing.get(file)
        if (!row) continue
        const replacement = parsedByHash.get(row.hash)
        if (replacement) {
          options.db.run("UPDATE files SET path = ?, mtime_ms = ?, indexed_at = ? WHERE id = ?", [
            replacement.file,
            replacement.mtime,
            Date.now(),
            row.id,
          ])
          options.db.run("UPDATE file_fts SET path = ? WHERE project_id = ? AND path = ?", [replacement.file, project.id, file])
          options.db.run("UPDATE symbol_fts SET path = ? WHERE project_id = ? AND path = ?", [replacement.file, project.id, file])
          consumed.add(replacement.file)
          parsedByHash.delete(row.hash)
          renamed++
          continue
        }
        if (!options.full) {
          statements.deleteFileFts.run(project.id, file)
          statements.deleteSymbolFts.run(project.id, file)
        }
        statements.deleteFile.run(row.id)
      }
    }

    const allFiles = new Set([...existing.keys(), ...seen])
    for (const item of parsed) {
      if (consumed.has(item.file)) continue
      const previous = existing.get(item.file)
      const fileId = previous
        ? previous.id
        : (options.db
            .query("INSERT INTO files (project_id, path, language, size, mtime_ms, hash, indexed_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id")
            .get(project.id, item.file, item.language, item.size, item.mtime, item.hash, Date.now()) as { id: number }).id
      if (previous) {
        statements.updateFile.run(item.language, item.size, item.mtime, item.hash, Date.now(), previous.id)
        statements.deleteSymbols.run(previous.id)
        statements.deleteImports.run(previous.id)
        statements.deleteRefs.run(previous.id)
        statements.deleteCalls.run(previous.id)
      }
      if (!options.full) {
        statements.deleteFileFts.run(project.id, item.file)
        statements.deleteSymbolFts.run(project.id, item.file)
      }
      const result = item.extraction
      fileIds.set(item.file, fileId)
      const symbolsStarted = performance.now()
      for (const symbol of result.symbols) {
        statements.insertSymbol.run(project.id, fileId, symbol.name, symbol.kind, symbol.line, symbol.exported ? 1 : 0, symbol.confidence)
        statements.insertSymbolFts.run(project.id, symbol.name, symbol.kind, item.file)
      }
      symbolsMs += performance.now() - symbolsStarted
      const importsStarted = performance.now()
      for (const imported of result.imports) {
        statements.insertImport.run(project.id, fileId, imported.specifier, resolveImport(item.file, imported.specifier, allFiles) ?? null, imported.line, imported.kind)
      }
      importsMs += performance.now() - importsStarted
      const callsStarted = performance.now()
      for (const call of result.calls) statements.insertCall.run(project.id, fileId, call.name, call.line)
      callsMs += performance.now() - callsStarted
      const ftsStarted = performance.now()
      statements.insertFileFts.run(project.id, item.file, item.content)
      fileFtsMs += performance.now() - ftsStarted
      indexed++
      symbols += result.symbols.length
    }

    // Resolve references for changed files after all symbols for this project are known.
    const refsStarted = performance.now()
    const known = new Set(
      (options.db.query("SELECT DISTINCT name FROM symbols WHERE project_id = ?").all(project.id) as { name: string }[]).map((row) => row.name),
    )
    for (const item of parsed) {
      if (consumed.has(item.file)) continue
      const fileId = fileIds.get(item.file)
      if (fileId === undefined) continue
      statements.deleteRefs.run(fileId)
      for (const [name, token] of item.extraction.tokens) {
        if (!known.has(name)) continue
        statements.insertRef.run(project.id, fileId, name, token.firstLine, token.count)
      }
    }

    refsMs = Math.round(performance.now() - refsStarted)
    const testLinksStarted = performance.now()
    options.db.run("DELETE FROM test_links WHERE project_id = ?", [project.id])
    const indexedPaths = (options.db.query("SELECT path FROM files WHERE project_id = ?").all(project.id) as { path: string }[]).map((row) => row.path)
    const pathSet = new Set(indexedPaths)
    const link = options.db.prepare("INSERT OR IGNORE INTO test_links (project_id, test_path, target_path) VALUES (?, ?, ?)")
    const testPaths = indexedPaths.filter((testPath) => /\.(test|spec)\.[^.]+$/.test(testPath) || /^test_.+\.py$/.test(path.posix.basename(testPath)))
    const testSet = new Set(testPaths)
    for (const testPath of testPaths) {
      for (const target of testTargets(testPath)) {
        if (pathSet.has(target)) link.run(project.id, testPath, target)
      }
    }
    const imported = options.db.query(
      "SELECT f.path AS test_path, i.resolved_path AS target FROM imports i JOIN files f ON f.id = i.from_file_id WHERE f.project_id = ? AND i.resolved_path IS NOT NULL",
    ).all(project.id) as { test_path: string; target: string }[]
    for (const item of imported) {
      if (testSet.has(item.test_path) && pathSet.has(item.target) && item.target !== item.test_path) {
        link.run(project.id, item.test_path, item.target)
      }
    }
    link.finalize()
    testLinksMs = Math.round(performance.now() - testLinksStarted)

    const fileCount = options.db.query("SELECT COUNT(*) AS count FROM files WHERE project_id = ?").get(project.id) as { count: number }
    const symbolCount = options.db.query("SELECT COUNT(*) AS count FROM symbols WHERE project_id = ?").get(project.id) as { count: number }
    options.db.run(
      `INSERT INTO index_meta (project_id, built_at, duration_ms, file_count, symbol_count) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(project_id) DO UPDATE SET built_at = excluded.built_at, duration_ms = excluded.duration_ms, file_count = excluded.file_count, symbol_count = excluded.symbol_count`,
      [project.id, Date.now(), Math.round(performance.now() - started), fileCount.count, symbolCount.count],
    )
  })
  // A full build is a derived-index rebuild. Trading power-loss durability for
  // bulk write speed is safe because a torn index can be rebuilt from source.
  // Incremental updates keep the configured durability.
  const previousSynchronous = options.full
    ? Number((options.db.query("PRAGMA synchronous").get() as { synchronous?: number } | null)?.synchronous ?? 2)
    : undefined
  const previousJournal = options.full ? String((options.db.query("PRAGMA journal_mode").get() as { journal_mode?: string } | null)?.journal_mode ?? "wal") : undefined
  if (options.full) {
    options.db.run("PRAGMA synchronous=OFF")
    options.db.run("PRAGMA journal_mode=MEMORY")
  }
  const transactionStarted = performance.now()
  let optimizeStarted = 0
  let optimizeMs = 0
  try {
    transaction()
    optimizeStarted = performance.now()
    options.db.run("PRAGMA optimize")
    optimizeMs = Math.round(performance.now() - optimizeStarted)
  } finally {
    if (previousSynchronous !== undefined) options.db.run(`PRAGMA synchronous=${previousSynchronous}`)
    if (previousJournal !== undefined) options.db.run(`PRAGMA journal_mode=${previousJournal}`)
    for (const statement of Object.values(statements)) statement.finalize()
  }

  return {
    root: project.root,
    projectId: project.id,
    files: seen.size,
    indexed,
    skipped,
    removed: removed.length - renamed,
    renamed,
    symbols,
    durationMs: Math.round(performance.now() - started),
    git,
    truncated,
    phasesMs: {
      enumerate: enumerateMs,
      read: readMs,
      parse: Math.round(parseMs),
      transaction: Math.round(performance.now() - transactionStarted),
      refs: refsMs,
      testLinks: testLinksMs,
      symbols: Math.round(symbolsMs),
      imports: Math.round(importsMs),
      calls: Math.round(callsMs),
      fileFts: Math.round(fileFtsMs),
      optimize: optimizeMs,
    },
  }
}

export async function changedSince(db: Database, root: string) {
  const project = projectKey(root)
  const rows = db.query("SELECT path FROM files WHERE project_id = ?").all(project) as { path: string }[]
  return new Set(rows.map((row) => row.path))
}

export async function gitChanged(root: string, staged = false) {
  return changedFiles(root, staged)
}

function testTargets(file: string): string[] {
  const targets: string[] = []
  const base = path.posix.basename(file)
  const directory = path.posix.dirname(file)
  const add = (value: string) => {
    if (path.posix.isAbsolute(value) || value.startsWith("..") || value === file) return
    targets.push(value)
  }
  const suffix = base.match(/^(.*)\.(test|spec)\.([^.]+)$/)
  if (suffix) add(path.posix.join(directory, `${suffix[1]}.${suffix[3]}`))
  const python = base.match(/^test_(.+)\.py$/)
  if (python && directory !== ".") add(path.posix.join(directory, `${python[1]}.py`))
  const pythonSuffix = base.match(/^(.+)_test\.py$/)
  if (pythonSuffix && directory !== ".") add(path.posix.join(directory, `${pythonSuffix[1]}.py`))
  return targets
}

function walk(root: string, ignore: ReturnType<typeof createIgnore>, maxFiles: number) {
  const result: string[] = []
  const stack = [root]
  while (stack.length > 0 && result.length < maxFiles * 2) {
    const directory = stack.pop()
    if (!directory) break
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const absolute = path.join(directory, entry.name)
      const relative = toPosix(path.relative(root, absolute))
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        if (ignore.ignores(relative, true)) continue
        stack.push(absolute)
        continue
      }
      if (!entry.isFile() || ignore.ignores(relative)) continue
      result.push(relative)
      if (result.length >= maxFiles * 2) break
    }
  }
  return result
}
