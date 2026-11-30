import fs from "node:fs"
import path from "node:path"
import { Database } from "bun:sqlite"
import { parseJsonc, editJsonc } from "./util/json.js"
import { chmodPrivate, ensureDir, writeFileAtomic } from "./util/fs.js"
import { opencodePaths, resolvePaths, type OcxPaths, type OpencodePaths } from "./paths.js"

export type ImportedFile = "opencode.jsonc" | "opencode.json" | "cli.json" | "tui.json"

export type OpencodeImportResult = {
  readonly source: { readonly config: string; readonly data: string }
  readonly target: { readonly config: string; readonly data: string }
  readonly imported: readonly ImportedFile[]
  readonly skipped: readonly ImportedFile[]
  readonly auth: "copied" | "present" | "missing"
  readonly credentials: "copied" | "present" | "deferred" | "unavailable"
  readonly providers: readonly string[]
  readonly directories: readonly string[]
  readonly errors: readonly string[]
}

export type OpencodeImportOptions = {
  readonly paths?: OcxPaths
  readonly source?: OpencodePaths
}

const CONFIG_FILES: readonly ImportedFile[] = ["opencode.jsonc", "opencode.json", "cli.json", "tui.json"]
const CONFIG_DIRECTORIES = ["agent", "command"] as const

/** Resolve the OpenCode roots independently of the active OCX isolation. */
export function opencodeSourcePaths(env: NodeJS.ProcessEnv = process.env): OpencodePaths {
  const source = { ...env }
  delete source.OCX_ISOLATED
  delete source.OCX_HOME
  delete source.OCX_CONFIG_DIR
  delete source.OCX_DATA_DIR
  delete source.OCX_STATE_DIR
  delete source.OCX_CACHE_DIR
  delete source.OCX_TMP_DIR
  return opencodePaths(source)
}

function relativePlugin(value: unknown, base: string): unknown {
  if (typeof value !== "string" || !/^\.{1,2}[\\/]/.test(value)) return value
  return path.resolve(base, value)
}

function rewriteArray(text: string, keyPath: (string | number)[], base: string, label: string): string {
  const parsed = parseJsonc<Record<string, unknown>>(text, label)
  let cursor: unknown = parsed
  for (const part of keyPath) {
    if (typeof cursor !== "object" || cursor === null) return text
    cursor = (cursor as Record<string | number, unknown>)[part]
  }
  if (!Array.isArray(cursor)) return text
  for (let index = 0; index < cursor.length; index++) {
    const value = cursor[index]
    const next = relativePlugin(value, base)
    if (next !== value) text = editJsonc(text, [...keyPath, index], next)
  }
  return text
}

function rewriteInstructions(text: string, base: string, label: string): string {
  const parsed = parseJsonc<Record<string, unknown>>(text, label)
  const value = parsed.instructions
  if (typeof value === "string") {
    const next = relativePlugin(value, base)
    return next === value ? text : editJsonc(text, ["instructions"], next)
  }
  if (Array.isArray(value)) return rewriteArray(text, ["instructions"], base, label)
  return text
}

function rewriteConfig(text: string, base: string, label: string): string {
  let next = text
  next = rewriteArray(next, ["plugin"], base, label)
  next = rewriteArray(next, ["plugins"], base, label)
  next = rewriteArray(next, ["skills", "paths"], base, label)
  next = rewriteInstructions(next, base, label)
  return next
}

async function copyConfigFile(source: string, target: string, rewrite: boolean): Promise<"copied" | "present"> {
  if (fs.existsSync(target)) return "present"
  let text = await Bun.file(source).text()
  if (rewrite) {
    try {
      text = rewriteConfig(text, path.dirname(source), source)
    } catch {
      // A config the importer cannot parse is still valid input for the upstream
      // loader. Preserve it byte-for-byte rather than blocking the install.
    }
  }
  await writeFileAtomic(target, text)
  return "copied"
}

function copyConfigDirectory(source: string, target: string): string | undefined {
  if (!fs.existsSync(source)) return undefined
  if (fs.existsSync(target)) return undefined
  ensureDir(path.dirname(target))
  fs.cpSync(source, target, { recursive: true, force: false, errorOnExist: false })
  return path.basename(target)
}

function copyAuth(source: string, target: string): "copied" | "present" | "missing" {
  if (!fs.existsSync(source)) return "missing"
  if (fs.existsSync(target)) return "present"
  ensureDir(path.dirname(target))
  fs.copyFileSync(source, target)
  chmodPrivate(target)
  return "copied"
}

type CredentialRow = {
  id: string
  integration_id: string
  label: string
  value: string
  time_created: number
  time_updated: number
}

/** Copy missing provider credentials from the OpenCode database into the OCX database. */
export function importCredentials(source: string, target: string): { status: "copied" | "present" | "deferred" | "unavailable"; providers: string[] } {
  if (!fs.existsSync(target)) return { status: "deferred", providers: [] }
  if (!fs.existsSync(source)) return { status: "unavailable", providers: [] }
  let sourceDb: Database | undefined
  let targetDb: Database | undefined
  try {
    sourceDb = new Database(source, { readonly: true })
    targetDb = new Database(target)
    targetDb.run("PRAGMA busy_timeout = 5000")
    const table = targetDb.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'credential'").get()
    if (!table) return { status: "unavailable", providers: [] }
    const existing = new Set(
      (targetDb.query("SELECT integration_id FROM credential").all() as Array<{ integration_id: string }>).map((row) => row.integration_id),
    )
    const rows = sourceDb
      .query("SELECT id, integration_id, label, value, time_created, time_updated FROM credential")
      .all() as CredentialRow[]
    const missing = rows.filter((row) => !existing.has(row.integration_id))
    if (missing.length === 0) return { status: "present", providers: rows.map((row) => row.integration_id) }
    const insert = targetDb.prepare(
      "INSERT OR IGNORE INTO credential (id, integration_id, label, value, time_created, time_updated) VALUES (?, ?, ?, ?, ?, ?)",
    )
    const write = targetDb.transaction((entries: CredentialRow[]) => {
      for (const row of entries) {
        insert.run(row.id, row.integration_id, row.label, row.value, row.time_created, row.time_updated)
      }
    })
    write(missing)
    return { status: "copied", providers: [...existing, ...missing.map((row) => row.integration_id)] }
  } catch {
    return { status: "unavailable", providers: [] }
  } finally {
    targetDb?.close()
    sourceDb?.close()
  }
}

/**
 * Import the existing OpenCode profile once, without replacing OCX-owned files.
 * Config is copied to the OCX config root; relative plugin/skill paths are made
 * absolute so the new file does not depend on OpenCode's directory layout.
 * Provider credentials are copied only when the OCX database already exists;
 * otherwise auth.json is copied and upstream's first-run migration imports it.
 */
export async function importOpencodeConfig(options: OpencodeImportOptions = {}): Promise<OpencodeImportResult> {
  const paths = options.paths ?? resolvePaths()
  const source = options.source ?? opencodeSourcePaths()
  const imported: ImportedFile[] = []
  const skipped: ImportedFile[] = []
  const errors: string[] = []
  const directories: string[] = []

  for (const name of CONFIG_FILES) {
    const from = path.join(source.config, name)
    const to = path.join(paths.config, name)
    if (!fs.existsSync(from)) continue
    try {
      const result = await copyConfigFile(from, to, name.startsWith("opencode."))
      if (result === "copied") imported.push(name)
      else skipped.push(name)
    } catch (cause) {
      errors.push(`${name}: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }

  for (const name of CONFIG_DIRECTORIES) {
    const copied = copyConfigDirectory(path.join(source.config, name), path.join(paths.config, name))
    if (copied) directories.push(copied)
  }

  const auth = copyAuth(path.join(source.data, "auth.json"), path.join(paths.data, "auth.json"))
  const credentials = importCredentials(source.db, process.env.OPENCODE_DB || path.join(paths.data, "opencode.db"))

  return {
    source: { config: source.config, data: source.data },
    target: { config: paths.config, data: paths.data },
    imported,
    skipped,
    auth,
    credentials: credentials.status,
    providers: credentials.providers,
    directories,
    errors,
  }
}
