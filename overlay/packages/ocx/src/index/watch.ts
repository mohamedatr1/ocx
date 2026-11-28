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
      const absolute = path.join(absoluteRoot, relative)
      const stat = fs.lstatSync(absolute, { bigint: true })
      if (!stat.isFile() || stat.isSymbolicLink()) continue
      // Filesystem timestamps can be identical for same-tick writes on Windows.
      // Hash small source files so an edit cannot hide behind an unchanged stat.
      const digest = stat.size <= 262_144n ? Bun.hash(fs.readFileSync(absolute)).toString(16) : "-"
      rows.push(`${relative}\0${stat.size}\0${stat.mtimeNs}\0${stat.ctimeNs}\0${digest}`)
    } catch {}
  }
  return rows.sort().join("\n")
}
