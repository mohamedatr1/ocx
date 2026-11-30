import { sha256 } from "../util/fs.js"

export type ContextKind = "requirement" | "security" | "test" | "defect" | "decision" | "index" | "memory"
export type ContextItem = {
  readonly id: string
  readonly source: string
  readonly text: string
  readonly score?: number
  /** Requirements, security constraints, unresolved defects, tests and decisions. */
  readonly kind?: ContextKind
  /** Mandatory items must not be silently dropped; if they do not fit, complete=false. */
  readonly mandatory?: boolean
}

export type PackOptions = {
  readonly budgetTokens: number
  readonly maxItems?: number
}

export type PackedContext = {
  readonly items: readonly ContextItem[]
  readonly tokens: number
  readonly omitted: number
  readonly mandatoryOmitted: number
  readonly complete: boolean
  readonly duplicates: number
  readonly cacheKey: string
  readonly limitations: readonly string[]
}

export function estimateTokens(text: string) {
  return Math.ceil(text.length / 4)
}

export function packContext(items: readonly ContextItem[], options: PackOptions): PackedContext {
  const maxItems = options.maxItems ?? 32
  const seen = new Set<string>()
  let duplicates = 0
  let omitted = 0
  let mandatoryOmitted = 0
  let tokens = 0
  const packed: ContextItem[] = []
  const ordered = [...items].toSorted((a, b) => Number(Boolean(b.mandatory)) - Number(Boolean(a.mandatory)) || (b.score ?? 0) - (a.score ?? 0))
  for (const item of ordered) {
    const key = sha256(item.text.trim())
    if (seen.has(key)) {
      duplicates++
      continue
    }
    seen.add(key)
    const cost = estimateTokens(item.text)
    if (packed.length >= maxItems || tokens + cost > options.budgetTokens) {
      omitted++
      if (item.mandatory) mandatoryOmitted++
      continue
    }
    packed.push(item)
    tokens += cost
  }
  const cacheKey = sha256(JSON.stringify({ budget: options.budgetTokens, maxItems, items: packed.map((item) => [item.id, item.source, item.text]) }))
  return {
    items: packed,
    tokens,
    omitted,
    mandatoryOmitted,
    complete: mandatoryOmitted === 0,
    duplicates,
    cacheKey,
    limitations: [
      "Token counts are chars/4 estimates; providers tokenize differently.",
      "Ranking uses caller-supplied scores; this module does not decide relevance.",
      "Truncation keeps whole items and may leave unused budget.",
      "Mandatory items are never silently dropped; mandatoryOmitted/complete must be handled by the caller.",
    ],
  }
}

export type RetrievalInput = {
  readonly index?: { readonly db: import("bun:sqlite").Database; readonly projectId: string }
  readonly memory?: { readonly db: import("bun:sqlite").Database; readonly projectId: string }
  readonly query: string
  readonly limit?: number
}

/**
 * Retrieve candidate context from local indexes. This deliberately returns
 * candidates only; packing and budget enforcement are separate so a caller
 * can add trusted instructions without mixing them into untrusted retrieval.
 */
export async function retrieveContext(input: RetrievalInput): Promise<ContextItem[]> {
  const limit = input.limit ?? 12
  const items: ContextItem[] = []
  if (input.index) {
    const { searchFiles, searchSymbols } = await import("../index/query.js")
    for (const hit of searchFiles(input.index.db, input.index.projectId, input.query, limit)) {
      items.push({ id: `file:${hit.path}`, source: "index:file", kind: "index", text: `${hit.path}\n${hit.snippet}`, score: 1 / (1 + Math.abs(hit.rank)) })
    }
    for (const hit of searchSymbols(input.index.db, input.index.projectId, input.query, limit)) {
      items.push({
        id: `symbol:${hit.path}:${hit.name}`,
        source: "index:symbol",
        kind: "index",
        text: `${hit.name} (${hit.kind}) at ${hit.path}:${hit.line}`,
        score: 1 / (1 + Math.abs(hit.rank)),
      })
    }
  }
  if (input.memory) {
    const { searchMemories } = await import("../memory/store.js")
    for (const hit of searchMemories(input.memory.db, input.memory.projectId, input.query, { limit })) {
      items.push({ id: `memory:${hit.id}`, source: "memory", kind: "memory", text: `${hit.title} [source=${hit.source}; verification=${hit.verification}]\n${hit.content}`, score: 1 / (1 + Math.abs(hit.rank)) })
    }
  }
  return items
}
