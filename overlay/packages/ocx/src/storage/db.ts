import fs from "node:fs"
import path from "node:path"
import { Database } from "bun:sqlite"
import { OcxError } from "../util/errors.js"
import { chmodPrivate, ensurePrivateDir } from "../util/fs.js"

export type Migration = {
  readonly version: number
  readonly name: string
  readonly statements: readonly string[]
}

export type OpenedDatabase = {
  readonly db: Database
  readonly path: string
  readonly version: number
}

const META = "CREATE TABLE IF NOT EXISTS ocx_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"

export function openDatabase(file: string, migrations: readonly Migration[], backupDir?: string): OpenedDatabase {
  ensurePrivateDir(path.dirname(file))
  const db = new Database(file, { create: true })
  db.run("PRAGMA journal_mode = WAL")
  db.run("PRAGMA foreign_keys = ON")
  db.run("PRAGMA busy_timeout = 5000")
  db.run("PRAGMA synchronous = NORMAL")
  chmodPrivate(file)
  chmodPrivate(`${file}-wal`)
  chmodPrivate(`${file}-shm`)
  db.run(META)
  const current = readVersion(db)
  const target = migrations.reduce((max, migration) => Math.max(max, migration.version), 0)
  if (current > target) {
    db.close()
    throw new OcxError(
      "database-too-new",
      `${file} has schema version ${current}, but this OCX build supports up to ${target}. Update OCX or use a newer build.`,
      2,
    )
  }
  if (current > 0 && current < target && backupDir) backupDatabase(db, file, backupDir, current)
  try {
    applyMigrations(db, migrations, current)
  } catch (error) {
    // Migrations run in a transaction, but a failed migration must not leave a
    // live SQLite handle behind (Windows keeps the file locked).
    db.close()
    throw error
  }
  return { db, path: file, version: readVersion(db) }
}

export function readVersion(db: Database) {
  const row = db.query("SELECT value FROM ocx_meta WHERE key = 'schema_version'").get() as { value?: string } | null
  const parsed = row?.value ? Number(row.value) : 0
  return Number.isFinite(parsed) ? parsed : 0
}

function applyMigrations(db: Database, migrations: readonly Migration[], current: number) {
  const pending = migrations.filter((migration) => migration.version > current).toSorted((a, b) => a.version - b.version)
  for (const migration of pending) {
    const run = db.transaction(() => {
      for (const statement of migration.statements) db.run(statement)
      db.run("INSERT INTO ocx_meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [
        String(migration.version),
      ])
      db.run("INSERT INTO ocx_meta (key, value) VALUES ('schema_name', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [
        migration.name,
      ])
    })
    run()
  }
}

function backupDatabase(db: Database, file: string, backupDir: string, version: number) {
  ensurePrivateDir(backupDir)
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const target = path.join(backupDir, `${path.basename(file)}.v${version}.${stamp}.bak`)
  try {
    db.run("VACUUM INTO ?", [target])
  } catch {
    fs.copyFileSync(file, target)
  }
  chmodPrivate(target)
}

export function quickCheck(db: Database) {
  const rows = db.query("PRAGMA quick_check").all() as { quick_check?: string }[]
  return rows.map((row) => row.quick_check ?? "unknown").join("; ")
}

export function fts5Available(db: Database) {
  try {
    db.run("CREATE VIRTUAL TABLE IF NOT EXISTS temp.ocx_fts_probe USING fts5(x)")
    db.run("DROP TABLE temp.ocx_fts_probe")
    return true
  } catch {
    return false
  }
}

export function tableExists(db: Database, name: string) {
  const row = db.query("SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name = ?").get(name)
  return Boolean(row)
}

export function closeQuietly(db: Database | undefined) {
  try {
    db?.close()
  } catch {}
}
