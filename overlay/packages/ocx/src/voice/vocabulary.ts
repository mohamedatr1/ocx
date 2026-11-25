import fs from "node:fs"
import type { OcxPaths } from "../paths.js"
import { openIndex } from "../index/store.js"
import { resolveProject } from "../index/query.js"
import { topLevel } from "../util/git.js"

// Builds a short, local-only vocabulary prompt from the project index.
// It never sends source text anywhere: the prompt is passed to the local engine.
export async function projectVocabulary(paths: OcxPaths, cwd = process.cwd()) {
  if (!fs.existsSync(paths.indexDb)) return []
  const root = (await topLevel(cwd)) ?? cwd
  const opened = openIndex(paths)
  try {
    const project = resolveProject(opened.db, root)
    const files = opened.db
      .query("SELECT path FROM files WHERE project_id = ? ORDER BY path LIMIT 20")
      .all(project.id) as { path: string }[]
    const symbols = opened.db
      .query("SELECT DISTINCT name FROM symbols WHERE project_id = ? ORDER BY name LIMIT 60")
      .all(project.id) as { name: string }[]
    return [...files.map((file) => file.path), ...symbols.map((symbol) => symbol.name)]
  } catch {
    return []
  } finally {
    opened.db.close()
  }
}

export function vocabularyPrompt(terms: readonly string[], maxChars = 800) {
  const unique = [...new Set(terms.filter((term) => term.length >= 3 && term.length <= 120))]
  if (unique.length === 0) return undefined
  let prompt = "Technical software dictation. Preserve these names exactly: "
  for (const term of unique) {
    if (prompt.length + term.length + 2 > maxChars) break
    prompt += `${term}, `
  }
  return prompt.replace(/,\s*$/, ".")
}
