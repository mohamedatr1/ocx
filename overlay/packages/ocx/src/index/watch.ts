import fs from "node:fs"
import path from "node:path"
import { createIgnore } from "./ignore.js"
import { toPosix } from "../util/fs.js"

/**
 * Stable-ish worktree fingerprint for non-Git projects. It deliberately uses
 * size + mtime rather than content hashing so the watch loop stays cheap; the
 * builder itself remains responsible for hash-based change detection.
 */
export async function treeSignature(root: string, exclude: readonly string[] = []): Promise<string> {
  const absoluteRoot = path.resolve(root)
  const ignore = createIgnore(absoluteRoot, exclude)
  const rows: string[] = []
  for await (const file of new Bun.Glob("**/*").scan({ cwd: absoluteRoot, onlyFiles: true, dot: true })) {
    const relative = toPosix(String(file)).replace(/^\.\//, "")
    if (!relative || ignore.ignores(relative)) continue
    try {
      const stat = fs.lstatSync(path.join(absoluteRoot, relative), { bigint: true })
      if (!stat.isFile() || stat.isSymbolicLink()) continue
      rows.push(`${relative}\0${stat.size}\0${stat.mtimeNs}\0${stat.ctimeNs}`)
    } catch {}
  }
  return rows.sort().join("\n")
}
