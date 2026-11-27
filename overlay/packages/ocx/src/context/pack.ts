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
