#!/usr/bin/env bun
/**
 * Remove only abandoned benchmark projects created under the OS temp directory.
 * User projects are never selected. Requires --yes for deletion.
 */
import os from "node:os"
import path from "node:path"
import { resolvePaths } from "../overlay/packages/ocx/src/paths"
import { clearProject, listProjects, openIndex } from "../overlay/packages/ocx/src/index/store"

const yes = process.argv.includes("--yes")
const paths = resolvePaths()
const opened = openIndex(paths)
try {
  const temp = path.resolve(os.tmpdir()).toLowerCase()
  const candidates = listProjects(opened.db).filter((project) => {
    const root = path.resolve(project.root).toLowerCase()
    if (!root.startsWith(temp + path.sep)) return false
    const name = path.basename(root)
    return name.startsWith("ocx-index-") || name.startsWith("ocx-context-bench-") || name.startsWith("ocx-verify-")
  })
  if (candidates.length === 0) {
    console.log("No benchmark projects found.")
    process.exit(0)
  }
  for (const project of candidates) console.log(`${project.id}  ${project.root}`)
  if (!yes) {
    console.log("Dry run. Re-run with --yes to remove these benchmark projects.")
    process.exit(0)
  }
  for (const project of candidates) {
    clearProject(opened.db, project.id)
    console.log(`removed ${project.id}`)
  }
  console.log(`Removed ${candidates.length} benchmark project(s).`)
} finally {
  opened.db.close()
}
