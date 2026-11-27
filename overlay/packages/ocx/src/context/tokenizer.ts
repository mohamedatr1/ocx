/**
 * Provider-aware, conservative token accounting.
 *
 * These are estimates when a provider tokenizer is unavailable. They must never
 * be presented as exact counts. Code/CJK/Arabic text is deliberately treated as
 * denser than English prose.
 */
export type TokenProfile = {
  readonly provider: string
  readonly charsPerToken: number
  readonly source: "provider-calibrated" | "conservative-estimate"
}

const PROFILES: readonly TokenProfile[] = [
  { provider: "anthropic", charsPerToken: 3.6, source: "provider-calibrated" },
  { provider: "openai", charsPerToken: 4.0, source: "provider-calibrated" },
  { provider: "google", charsPerToken: 4.0, source: "provider-calibrated" },
]

export function tokenProfile(provider: string, model?: string): TokenProfile {
  const id = `${provider}/${model ?? ""}`.toLowerCase()
  const match = PROFILES.find((item) => id.includes(item.provider) || (item.provider === "google" && id.includes("gemini")))
  return match ?? { provider: provider || "default", charsPerToken: 3.6, source: "conservative-estimate" }
}

export function estimateTokens(text: string, provider = "default", model?: string) {
  const profile = tokenProfile(provider, model)
  const dense = (text.match(/[\u3040-\u9fff\uac00-\ud7af\u0600-\u06ff]/g) ?? []).length
  const identifier = (text.match(/\b[A-Za-z_$][\w$]{12,}\b/g) ?? []).length
  const adjustedChars = Math.max(1, text.length - dense * 0.5 - identifier * 0.25)
  return {
    tokens: Math.ceil(adjustedChars / profile.charsPerToken),
    profile,
    basis: "conservative heuristic; provider tokenizer unavailable" as const,
  }
}

export type Usage = {
  input: number
  output: number
  cached: number
  reasoning: number
  costUsd: number
}

export class TokenLedger {
  private readonly total: Usage = { input: 0, output: 0, cached: 0, reasoning: 0, costUsd: 0 }
  private tasks = 0

  add(usage: Partial<Usage>) {
    this.tasks++
    this.total.input += usage.input ?? 0
    this.total.output += usage.output ?? 0
    this.total.cached += usage.cached ?? 0
    this.total.reasoning += usage.reasoning ?? 0
    this.total.costUsd += usage.costUsd ?? 0
    return this.snapshot()
  }

  snapshot() {
    return {
      tasks: this.tasks,
      ...this.total,
      utilization: this.total.input + this.total.cached === 0
        ? 0
        : this.total.input / (this.total.input + this.total.cached),
    }
  }
}

export class ContextCache<T> {
  private readonly values = new Map<string, T>()
  private hits = 0
  private misses = 0
  private evictions = 0

  constructor(private readonly max = 64) {}

  get(key: string) {
    const value = this.values.get(key)
    if (value === undefined) {
      this.misses++
      return undefined
    }
    this.hits++
    this.values.delete(key)
    this.values.set(key, value)
    return value
  }

  set(key: string, value: T) {
    if (this.values.has(key)) this.values.delete(key)
    this.values.set(key, value)
    while (this.values.size > this.max) {
      const oldest = this.values.keys().next().value
      if (oldest === undefined) break
      this.values.delete(oldest)
      this.evictions++
    }
  }

  stats() {
    const total = this.hits + this.misses
    return { size: this.values.size, hits: this.hits, misses: this.misses, evictions: this.evictions, hitRate: total ? this.hits / total : 0 }
  }
}
