import { packContext, type ContextItem } from "./pack.js"

export type EvidenceLevel = "L1" | "L2" | "L3"
export type HierarchicalItem = ContextItem & { readonly level: EvidenceLevel; readonly required?: boolean }

export type HierarchicalResult = {
  readonly items: readonly HierarchicalItem[]
  readonly tokens: number
  readonly omitted: number
  readonly level: EvidenceLevel
  readonly limitations: readonly string[]
}

/**
 * Select the smallest sufficient evidence set. L1 is always preferred, then L2,
 * then L3. Required items are admitted even when a lower level would otherwise
 * fill the budget; the caller must still enforce a hard provider cap.
 */
export function selectHierarchical(items: readonly HierarchicalItem[], budgetTokens: number): HierarchicalResult {
  const rank = { L1: 0, L2: 1, L3: 2 } as const
  const ordered = [...items].toSorted((a, b) => {
    if (a.required !== b.required) return a.required ? -1 : 1
    const level = rank[a.level] - rank[b.level]
    return level !== 0 ? level : (b.score ?? 0) - (a.score ?? 0)
  })
  const required = ordered.filter((item) => item.required)
  const optional = ordered.filter((item) => !item.required)
  const packedRequired = packContext(required, { budgetTokens, maxItems: required.length })
  const remaining = Math.max(0, budgetTokens - packedRequired.tokens)
  const packedOptional = packContext(optional, { budgetTokens: remaining, maxItems: 32 })
  const selected = [...packedRequired.items, ...packedOptional.items] as HierarchicalItem[]
  const highest = selected.reduce<EvidenceLevel>((level, item) => (item.level === "L3" ? "L3" : item.level === "L2" && level !== "L3" ? "L2" : level), "L1")
  return {
    items: selected,
    tokens: packedRequired.tokens + packedOptional.tokens,
    omitted: packedRequired.omitted + packedOptional.omitted,
    level: highest,
    limitations: [
      "Selection is deterministic and uses caller-supplied levels/scores.",
      "Required evidence can exceed a nominal budget; the caller must enforce provider hard limits.",
      "No semantic ranking is performed here.",
    ],
  }
}
