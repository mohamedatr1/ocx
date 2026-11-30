import fs from "node:fs"
import path from "node:path"
import type { Database } from "bun:sqlite"
import { detectProject, type Detection, type ProjectMap } from "./detectors.js"

export type ProjectDna = {
  readonly root: string
  readonly languages: readonly { language: string; files: number }[]
  readonly directories: readonly { path: string; files: number }[]
  readonly entryPoints: readonly string[]
  readonly topSymbols: readonly { name: string; kind: string; path: string; exported: boolean }[]
  readonly testFiles: readonly string[]
  readonly configFiles: readonly string[]
  readonly frameworks: readonly Detection[]
  readonly buildTools: readonly Detection[]
  readonly boundaries: readonly string[]
  readonly apiSurfaces: readonly string[]
  readonly schemaFiles: readonly string[]
  readonly deployFiles: readonly string[]
  readonly limitations: readonly string[]
}

const ENTRY_NAMES = new Set(["index.ts", "index.tsx", "main.ts", "main.tsx", "app.ts", "app.tsx", "server.ts", "server.tsx", "cli.ts", "main.py", "app.py", "main.go", "main.rs"])

/** Deterministic project summary derived only from the local index. */
export function projectDna(db: Database, projectId: string, root: string): ProjectDna {
  const languages = db
    .query("SELECT language, COUNT(*) AS files FROM files WHERE project_id = ? GROUP BY language ORDER BY files DESC, language")
    .all(projectId) as { language: string; files: number }[]
  const directories = db
    .query("SELECT CASE WHEN instr(path, '/') = 0 THEN '.' ELSE substr(path, 1, instr(path, '/') - 1) END AS path, COUNT(*) AS files FROM files WHERE project_id = ? GROUP BY path ORDER BY files DESC, path LIMIT 20")
    .all(projectId) as { path: string; files: number }[]
  const entryPoints = (db.query("SELECT path FROM files WHERE project_id = ? ORDER BY path").all(projectId) as { path: string }[])
    .map((row) => row.path)
    .filter((file) => ENTRY_NAMES.has(file.split("/").pop() ?? ""))
    .slice(0, 20)
  const topSymbols = db
    .query("SELECT s.name, s.kind, f.path, s.exported FROM symbols s JOIN files f ON f.id = s.file_id WHERE s.project_id = ? AND s.exported = 1 ORDER BY s.name, f.path, s.line LIMIT 40")
    .all(projectId) as { name: string; kind: string; path: string; exported: number }[]
  const testFiles = (db.query("SELECT path FROM files WHERE project_id = ? AND (path LIKE '%.test.%' OR path LIKE '%.spec.%' OR path LIKE 'test/%' OR path LIKE 'tests/%' OR path LIKE '%/__tests__/%') ORDER BY path LIMIT 30").all(projectId) as { path: string }[]).map((row) => row.path)
  const knownConfigs = ["package.json", "pyproject.toml", "Cargo.toml", "go.mod", "pom.xml", "build.gradle", "build.gradle.kts", "tsconfig.json", "bun.lock", "bun.lockb", "pnpm-lock.yaml", "yarn.lock"]
  const configFiles = [...new Set([
    ...knownConfigs.filter((file) => fs.existsSync(path.join(root, file))),
    ...(db.query("SELECT path FROM files WHERE project_id = ? AND (path IN ('package.json','pyproject.toml','Cargo.toml','go.mod','pom.xml','build.gradle','build.gradle.kts','tsconfig.json') OR path LIKE '%.config.%') ORDER BY path LIMIT 20").all(projectId) as { path: string }[]).map((row) => row.path),
  ])]
  const files = (db.query("SELECT path FROM files WHERE project_id = ? ORDER BY path").all(projectId) as { path: string }[]).map((row) => row.path)
  const map: ProjectMap = detectProject({ root, files })
  return {
    root,
    languages,
    directories,
    entryPoints,
    topSymbols: topSymbols.map((row) => ({ ...row, exported: Boolean(row.exported) })),
    testFiles,
    configFiles,
    ...map,
    limitations: [
      "Entry points are filename heuristics, not runtime discovery.",
      "Top symbols are exported declarations from the index, not a dependency graph.",
      "Test files are path conventions; coverage is not available.",
      "Framework/build/schema/deploy detection is manifest and path heuristics, not execution.",
    ],
  }
}
