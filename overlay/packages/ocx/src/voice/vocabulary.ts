import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { openIndex } from "../index/store.js"
import { resolveProject } from "../index/query.js"
import { topLevel, trackedFiles } from "../util/git.js"

const SOURCE = /\.(?:ts|tsx|js|jsx|py|go|rs|java|cs|rb|php)$/i
const MARKERS = [
  "package.json",
  "pyproject.toml",
  "Cargo.toml",
  "go.mod",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "deno.json",
  "bun.lock",
  "composer.json",
  "Gemfile",
]

// Builds a short, local-only vocabulary prompt from the project index.
// It never sends source text anywhere: the prompt is passed to the local engine.
export async function projectVocabulary(paths: OcxPaths, cwd = process.cwd()) {
  const root = (await topLevel(cwd)) ?? cwd
  if (fs.existsSync(paths.indexDb)) {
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
      // Fall back to a bounded repository scan when this project has no index.
    } finally {
      opened.db.close()
    }
  }
  return fallbackVocabulary(root)
}

async function fallbackVocabulary(root: string) {
  if (!MARKERS.some((file) => fs.existsSync(path.join(root, file)))) return []
  const tracked = await trackedFiles(root)
  const files = (tracked.length > 0 ? tracked : walkSources(root)).filter((file) => SOURCE.test(file)).slice(0, 20)
  const identifiers = new Set<string>()
  for (const file of files.slice(0, 12)) {
    const absolute = path.join(root, file)
    try {
      if (fs.statSync(absolute).size > 120_000) continue
      const text = fs.readFileSync(absolute, "utf8")
      for (const match of text.matchAll(/\b(?:export\s+)?(?:async\s+)?(?:function|class|interface|type|enum|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) {
        if (match[1]) identifiers.add(match[1])
      }
    } catch {
      // Ignore unreadable files; the prompt is best-effort.
    }
  }
  return [...files.map((file) => file.replaceAll("\\", "/")), ...identifiers]
}

function walkSources(root: string, limit = 200) {
  const result: string[] = []
  const stack = [root]
  while (stack.length > 0 && result.length < limit) {
    const directory = stack.pop()
    if (!directory) break
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if ([".git", ".cache", "node_modules", "dist", "build", "vendor"].includes(entry.name)) continue
      const absolute = path.join(directory, entry.name)
      if (entry.isDirectory()) stack.push(absolute)
      else if (SOURCE.test(entry.name)) result.push(path.relative(root, absolute))
    }
  }
  return result
}

const ARABIC_MIXED_PROMPT =
  "Technical Arabic and English dictation. Keep English technical terms, code identifiers, paths and acronyms in Latin script; do not translate them into Arabic."

export function promptForLanguage(language: string, projectTerms: readonly string[], customTerms: readonly string[]) {
  // A long English identifier list biases small Whisper models away from the
  // Arabic audio. For Arabic, use a short code-switching instruction and let
  // the deterministic mixed-script normalizer restore known loanwords.
  if (language.startsWith("ar")) return ARABIC_MIXED_PROMPT
  return vocabularyPrompt([...projectTerms, ...customTerms], 600, language)
}

export function vocabularyPrompt(terms: readonly string[], maxChars = 800, language = "en") {
  const unique = [...new Set(terms.filter((term) => term.length >= 3 && term.length <= 120))]
  if (unique.length === 0) return undefined
  const prefix = language.startsWith("ar")
    ? "Technical Arabic and English dictation. English technical terms may be mixed into Arabic. Keep Latin code identifiers, paths and acronyms exactly as written; do not translate them into Arabic script. Preserve these names: "
    : language.startsWith("ur") || language.startsWith("fa")
      ? "Technical dictation with mixed English terms. Preserve Latin code identifiers, paths and acronyms exactly: "
      : "Technical software dictation. Preserve these names exactly: "
  let prompt = prefix
  for (const term of unique) {
    if (prompt.length + term.length + 2 > maxChars) break
    prompt += `${term}, `
  }
  return prompt.replace(/,\s*$/, ".")
}
