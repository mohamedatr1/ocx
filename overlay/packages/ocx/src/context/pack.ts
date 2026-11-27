import { sha256 } from "../util/fs.js"

export type ContextItem = {
  readonly id: string
  readonly source: string
  readonly text: string
  readonly score?: number
}

export type PackOptions = {
  readonly budgetTokens: number
  readonly maxItems?: number
}

export type PackedContext = {
  readonly items: readonly ContextItem[]
  readonly tokens: number
  readonly omitted: number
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
  let tokens = 0
  const packed: ContextItem[] = []
  for (const item of [...items].toSorted((a, b) => (b.score ?? 0) - (a.score ?? 0))) {
    const key = sha256(item.text.trim())
    if (seen.has(key)) {
      duplicates++
      continue
    }
    seen.add(key)
    const cost = estimateTokens(item.text)
    if (packed.length >= maxItems || tokens + cost > options.budgetTokens) {
      omitted++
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
    duplicates,
    cacheKey,
    limitations: [
      "Token counts are chars/4 estimates; providers tokenize differently.",
      "Ranking uses caller-supplied scores; this module does not decide relevance.",
      "Truncation keeps whole items and may leave unused budget.",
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
      items.push({ id: `file:${hit.path}`, source: "index:file", text: `${hit.path}\n${hit.snippet}`, score: 1 / (1 + Math.abs(hit.rank)) })
    }
    for (const hit of searchSymbols(input.index.db, input.index.projectId, input.query, limit)) {
      items.push({
        id: `symbol:${hit.path}:${hit.name}`,
        source: "index:symbol",
        text: `${hit.name} (${hit.kind}) at ${hit.path}:${hit.line}`,
        score: 1 / (1 + Math.abs(hit.rank)),
      })
    }
  }
  if (input.memory) {
    const { searchMemories } = await import("../memory/store.js")
    for (const hit of searchMemories(input.memory.db, input.memory.projectId, input.query, { limit })) {
      items.push({ id: `memory:${hit.id}`, source: "memory", text: `${hit.title}\n${hit.content}`, score: 1 / (1 + Math.abs(hit.rank)) })
    }
  }
  return items
}
