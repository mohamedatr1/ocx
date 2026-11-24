import type { OcxPaths } from "../paths.js"
import { readJson } from "../util/self.js"

export type ModelInfo = {
  readonly id: string
  readonly providerID: string
  readonly name?: string
  readonly status?: string
  readonly enabled?: boolean
  readonly limit?: { readonly context?: number; readonly output?: number }
  readonly cost?: readonly { readonly input?: number; readonly output?: number; readonly tier?: { readonly size?: number } }[]
  readonly capabilities?: { readonly tools?: boolean; readonly reasoning?: boolean; readonly input?: readonly string[]; readonly output?: readonly string[] }
  readonly variants?: readonly string[]
  readonly time?: { readonly released?: number }
}

export type TaskCategory =
  | "explanation"
  | "exploration"
  | "refactoring"
  | "architecture"
  | "debugging"
  | "tests"
  | "security"
  | "documentation"
  | "large-context"

export const TASK_CATEGORIES: readonly TaskCategory[] = [
  "explanation",
  "exploration",
  "refactoring",
  "architecture",
  "debugging",
  "tests",
  "security",
  "documentation",
  "large-context",
]

export type BenchmarkRecord = {
  readonly model: string
  readonly runs: number
  readonly successes: number
  readonly avgLatencyMs: number | null
  readonly updatedAt: string
  readonly tokens?: { input: number; output: number } | null
  readonly costUsd?: number | null
  readonly source: "measured" | "reported"
}

export type Recommendation = {
  readonly model: string
  readonly score: number
  readonly reasons: string[]
  readonly context: number | null
  readonly capabilities: { tools: boolean; reasoning: boolean }
  readonly estimatedCostUsd: number | null
  readonly costBasis: "metadata-estimate" | "unavailable"
  readonly benchmark?: BenchmarkRecord
}

const WEIGHTS: Record<TaskCategory, { context: number; cost: number; tools: number; reasoning: number; recency: number }> = {
  explanation: { context: 0.2, cost: 0.55, tools: 0.05, reasoning: 0.1, recency: 0.1 },
  exploration: { context: 0.5, cost: 0.25, tools: 0.2, reasoning: 0.05, recency: 0.05 },
  refactoring: { context: 0.3, cost: 0.25, tools: 0.3, reasoning: 0.1, recency: 0.05 },
  architecture: { context: 0.4, cost: 0.1, tools: 0.15, reasoning: 0.3, recency: 0.05 },
  debugging: { context: 0.35, cost: 0.2, tools: 0.25, reasoning: 0.15, recency: 0.05 },
  tests: { context: 0.25, cost: 0.35, tools: 0.3, reasoning: 0.05, recency: 0.05 },
  security: { context: 0.35, cost: 0.05, tools: 0.2, reasoning: 0.35, recency: 0.05 },
  documentation: { context: 0.2, cost: 0.5, tools: 0.05, reasoning: 0.15, recency: 0.1 },
  "large-context": { context: 0.8, cost: 0.05, tools: 0.1, reasoning: 0.05, recency: 0 },
}

export function recommendModels(
  models: readonly ModelInfo[],
  task: TaskCategory,
  options: { profiles?: Record<string, string[]>; benchmarks?: BenchmarkRecord[]; limit?: number } = {},
): Recommendation[] {
  const weights = WEIGHTS[task]
  const available = models.filter((model) => model.enabled !== false && model.status !== "deprecated")
  const maxContext = Math.max(0, ...available.map((model) => model.limit?.context ?? 0))
  const maxCost = Math.max(0, ...available.map((model) => price(model) ?? 0))
  const now = Date.now()
  const maxAge = Math.max(1, ...available.map((model) => now - (model.time?.released ?? 0)))
  const profile = options.profiles?.[task]
  const profileSet = new Set(profile ?? [])
  const benchmarks = new Map((options.benchmarks ?? []).map((record) => [record.model, record]))

  return available
    .map((model) => {
      const id = `${model.providerID}/${model.id}`
      const context = model.limit?.context ?? null
      const cost = price(model)
      const contextScore = context ? Math.min(1, context / Math.max(1, maxContext)) : 0
      const costScore = cost === null ? 0.5 : maxCost === 0 ? 1 : 1 - Math.min(1, cost / maxCost)
      const tools = Boolean(model.capabilities?.tools)
      const reasoning = Boolean(model.capabilities?.reasoning)
      const recency = model.time?.released ? 1 - Math.min(1, (now - model.time.released) / maxAge) : 0.5
      let score =
        contextScore * weights.context +
        costScore * weights.cost +
        (tools ? 1 : 0) * weights.tools +
        (reasoning ? 1 : 0) * weights.reasoning +
        recency * weights.recency
      const reasons: string[] = []
      if (context) reasons.push(`${Math.round(context / 1000)}k context`)
      if (cost !== null) reasons.push(`$${cost.toFixed(2)}/M input`)
      if (tools) reasons.push("tool-capable")
      if (reasoning) reasons.push("reasoning model")
      if (profileSet.has(id) || profileSet.has(model.id)) {
        score += 1
        reasons.unshift("user profile preference")
      }
      if (task === "large-context" && context && context < 100_000) {
        score -= 0.5
        reasons.push("below 100k context for a large-context task")
      }
      if (task === "security" && !reasoning) reasons.push("no explicit reasoning capability in metadata")
      if ((task === "refactoring" || task === "tests" || task === "exploration") && !tools) {
        score -= 0.5
        reasons.push("not tool-capable")
      }
      const benchmark = benchmarks.get(id)
      if (benchmark) {
        reasons.push(`measured: ${benchmark.successes}/${benchmark.runs} successful, ${benchmark.avgLatencyMs ?? "?"}ms average`)
        score += benchmark.runs > 0 ? (benchmark.successes / benchmark.runs) * 0.2 : 0
      }
      return {
        model: id,
        score: Math.round(score * 1000) / 1000,
        reasons,
        context,
        capabilities: { tools, reasoning },
        estimatedCostUsd: estimateCost(model),
        costBasis: cost === null ? "unavailable" : "metadata-estimate",
        benchmark,
      } satisfies Recommendation
    })
    .filter((recommendation) => recommendation.model)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, options.limit ?? 5)
}

// USD per million input tokens. Only the untiered text price is used for a stable estimate.
function price(model: ModelInfo) {
  const entry = model.cost?.find((cost) => !cost.tier) ?? model.cost?.[0]
  const value = entry?.input
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

// Explicit assumption: 25k input and 2k output tokens for one representative task.
// This is an estimate, not a measured cost.
function estimateCost(model: ModelInfo) {
  const entry = model.cost?.find((cost) => !cost.tier) ?? model.cost?.[0]
  if (typeof entry?.input !== "number" || typeof entry?.output !== "number") return null
  return Math.round(((entry.input * 25 + entry.output * 2) / 1000) * 1000) / 1000
}

export function benchmarkPath(paths: OcxPaths) {
  return `${paths.data}/model-benchmarks.json`
}

export function loadBenchmarks(paths: OcxPaths): BenchmarkRecord[] {
  const file = benchmarkPath(paths)
  const value = readJson<unknown>(file, [])
  return Array.isArray(value) ? (value as BenchmarkRecord[]) : []
}
