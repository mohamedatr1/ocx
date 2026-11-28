import fs from "node:fs"
import path from "node:path"
import type { OcxConfig } from "../config.js"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { buildIndex } from "./builder.js"
import { openIndex } from "./store.js"

export type RebuildResult = Awaited<ReturnType<typeof buildIndex>>
type RebuildInput = {
  readonly paths: OcxPaths
  readonly root: string
  readonly config: OcxConfig
  readonly privateRoots?: readonly string[]
  /** Test-only fault injection; the CLI never supplies this. */
  readonly fault?: (phase: "snapshot" | "build" | "checkpoint" | "before-activate" | "after-previous" | "after-activate") => void
}

function filesFor(target: string) {
  return [target, `${target}-wal`, `${target}-shm`, `${target}-journal`]
}

function removeFiles(target: string) {
  for (const file of filesFor(target)) {
    try { fs.rmSync(file, { force: true }) } catch {}
  }
}

function checkpoint(file: string, paths: OcxPaths) {
  const opened = openIndex({ ...paths, indexDb: file })
  try {
    opened.db.run("PRAGMA wal_checkpoint(TRUNCATE)")
  } finally {
    opened.db.close()
  }
}

function healthy(file: string, paths: OcxPaths) {
  try {
    const opened = openIndex({ ...paths, indexDb: file })
    try {
      const rows = opened.db.query("PRAGMA quick_check").all() as { quick_check?: string }[]
      return rows.every((row) => (row.quick_check ?? "").toLowerCase() === "ok")
    } finally {
      opened.db.close()
    }
  } catch {
    return false
  }
}

/**
 * Recover a previous full rebuild after a crash. The active database is never
 * replaced until the temporary database has been built, checkpointed and
 * integrity-checked. The previous database is retained as one rollback
 * generation.
 */
export function recoverIndexRebuild(paths: OcxPaths): "none" | "restored" | "cleaned" {
  const target = paths.indexDb
  const temp = `${target}.rebuild`
  const previous = `${target}.previous`
  if (!fs.existsSync(target)) {
    if (fs.existsSync(previous)) {
      fs.renameSync(previous, target)
      removeFiles(temp)
      return "restored"
    }
    removeFiles(temp)
    return "none"
  }
  if (!healthy(target, paths) && fs.existsSync(previous) && healthy(previous, paths)) {
    removeFiles(target)
    fs.renameSync(previous, target)
    removeFiles(temp)
    return "restored"
  }
  removeFiles(temp)
  removeFiles(previous)
  return "cleaned"
}

/**
 * Build a full project index in a private temporary database and activate it
 * only after validation. The active index remains untouched on failure.
 */
export async function rebuildIndex(input: RebuildInput): Promise<RebuildResult> {
  const { paths, root, config } = input
  recoverIndexRebuild(paths)
  const target = paths.indexDb
  const temp = `${target}.rebuild`
  const previous = `${target}.previous`
  removeFiles(temp)
  fs.mkdirSync(path.dirname(target), { recursive: true })

  if (fs.existsSync(target) && !healthy(target, paths)) {
    throw new OcxError("index-corrupt", `existing index is corrupt: ${target}; rebuild it explicitly with "ocx index build"`, 4)
  }
  // Snapshot the active database (including other projects) before rebuilding
  // this project. VACUUM INTO creates a consistent single-file copy.
  input.fault?.("snapshot")
  if (fs.existsSync(target)) {
    const source = openIndex(paths)
    try {
      source.db.run("VACUUM INTO ?", [temp])
    } finally {
      source.db.close()
    }
  }

  input.fault?.("build")
  let stats: RebuildResult
  const opened = openIndex({ ...paths, indexDb: temp })
  try {
    stats = await buildIndex({ root, db: opened.db, config, full: true, privateRoots: input.privateRoots })
    const check = opened.db.query("PRAGMA quick_check").all() as { quick_check?: string }[]
    if (!check.every((row) => (row.quick_check ?? "").toLowerCase() === "ok")) {
      throw new OcxError("index-integrity", "rebuilt index failed integrity check; active index was not replaced", 4)
    }
    const meta = opened.db.query("SELECT file_count, symbol_count FROM index_meta WHERE project_id = ?").get(stats.projectId) as { file_count?: number; symbol_count?: number } | null
    if (!meta) throw new OcxError("index-incomplete", "rebuilt index has no completion metadata; active index was not replaced", 4)
    opened.db.run("PRAGMA wal_checkpoint(TRUNCATE)")
  } finally {
    opened.db.close()
  }

  input.fault?.("checkpoint")
  checkpoint(temp, paths)
  // Validate again after checkpoint/close, then activate with one rollback copy.
  if (!healthy(temp, paths)) throw new OcxError("index-integrity", "rebuilt index is not healthy after checkpoint", 4)
  input.fault?.("before-activate")
  if (fs.existsSync(previous)) removeFiles(previous)
  if (fs.existsSync(target)) fs.renameSync(target, previous)
  input.fault?.("after-previous")
  try {
    fs.renameSync(temp, target)
  } catch (error) {
    if (fs.existsSync(previous) && !fs.existsSync(target)) fs.renameSync(previous, target)
    throw new OcxError("index-activation", `could not activate rebuilt index: ${error instanceof Error ? error.message : String(error)}`, 1)
  }
  input.fault?.("after-activate")
  removeFiles(temp)
  // Keep `previous` until the next successful rebuild to provide one rollback
  // generation. It is cleaned by recoverIndexRebuild on startup.
  return stats
}
