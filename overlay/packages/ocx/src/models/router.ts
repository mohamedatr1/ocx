import { recommendModels, type BenchmarkRecord, type ModelInfo, type Recommendation, type TaskCategory } from "./recommend.js"

export type Capability = {
  readonly model: string
  readonly context: number | null
  readonly tools: boolean
  readonly reasoning: boolean
  readonly input: readonly string[]
  readonly output: readonly string[]
}

export type RouteOptions = {
  readonly profiles?: Record<string, string[]>
  readonly benchmarks?: readonly BenchmarkRecord[]
  readonly allowedProviders?: readonly string[]
  readonly blockedProviders?: readonly string[]
  readonly override?: string
  readonly limit?: number
  readonly minSuccessRate?: number
  readonly required?: {
    readonly tools?: boolean
    readonly reasoning?: boolean
    readonly minContext?: number
    readonly input?: string
    readonly output?: string
  }
}

export type RouteDecision = {
  readonly task: TaskCategory
  readonly primary: Recommendation | null
  readonly fallback: Recommendation | null
  readonly candidates: readonly Recommendation[]
  readonly capabilities: readonly Capability[]
  readonly policy: {
    readonly allowedProviders: readonly string[]
    readonly blockedProviders: readonly string[]
    readonly override: string | null
  }
  readonly explanation: readonly string[]
  readonly limitations: readonly string[]
}

export function capabilityRegistry(models: readonly ModelInfo[]): Capability[] {
  return models.map((model) => ({
    model: `${model.providerID}/${model.id}`,
    context: model.limit?.context ?? null,
    tools: Boolean(model.capabilities?.tools),
    reasoning: Boolean(model.capabilities?.reasoning),
    input: model.capabilities?.input ?? [],
    output: model.capabilities?.output ?? [],
  }))
}

export function routeModel(models: readonly ModelInfo[], task: TaskCategory, options: RouteOptions = {}): RouteDecision {
  const allowed = new Set(options.allowedProviders ?? [])
  const blocked = new Set(options.blockedProviders ?? [])
  const filtered = models.filter((model) => {
    if (allowed.size > 0 && !allowed.has(model.providerID)) return false
    return !blocked.has(model.providerID)
  })
  const compatible = filtered.filter((model) => {
    const required = options.required
    if (!required) return true
    if (required.tools && !model.capabilities?.tools) return false
    if (required.reasoning && !model.capabilities?.reasoning) return false
    if (required.minContext !== undefined && (model.limit?.context ?? 0) < required.minContext) return false
    if (required.input && !model.capabilities?.input?.includes(required.input)) return false
    if (required.output && !model.capabilities?.output?.includes(required.output)) return false
    return true
  })
  const recommendations = recommendModels(compatible, task, {
    profiles: options.profiles,
    benchmarks: options.benchmarks ? [...options.benchmarks] : undefined,
    limit: options.limit ?? 5,
  })
  const override = options.override
  const overrideIndex = override ? recommendations.findIndex((item) => item.model === override) : -1
  if (overrideIndex > 0) recommendations.unshift(recommendations.splice(overrideIndex, 1)[0]!)
  const qualified = options.minSuccessRate === undefined
    ? recommendations
    : recommendations.filter((item) => {
        if (!item.benchmark || item.benchmark.runs <= 0) return false
        return item.benchmark.successes / item.benchmark.runs >= options.minSuccessRate!
      })
  const primary = qualified[0] ?? null
  const fallback = qualified[1] ?? null
  const explanation: string[] = []
  if (override) explanation.push(overrideIndex >= 0 ? `explicit override ${override}` : `override ${override} is unavailable; using ranked policy`)
  if (allowed.size > 0) explanation.push(`provider allowlist: ${[...allowed].join(", ")}`)
  if (blocked.size > 0) explanation.push(`provider denylist: ${[...blocked].join(", ")}`)
  if (options.required) explanation.push(`required capabilities filtered ${filtered.length - compatible.length} incompatible model(s)`)
  if (!primary) explanation.push("no model matched the provider policy and required capabilities")
  else explanation.push(`selected ${primary.model} for ${task} from ${qualified.length} eligible model(s)`)
  const limitations = [
    "scores use catalog metadata and recorded OCX benchmarks, not a fresh task evaluation",
    "no automatic switch is performed unless the caller acts on this decision",
    "required capabilities are enforced before ranking; incompatible models are not used as a silent fallback",
    ...(options.minSuccessRate === undefined ? [] : [`quality gate requires measured success ≥ ${options.minSuccessRate}`]),
  ]
  return {
    task,
    primary,
    fallback,
    candidates: qualified,
    capabilities: capabilityRegistry(filtered),
    policy: { allowedProviders: [...allowed], blockedProviders: [...blocked], override: override ?? null },
    explanation,
    limitations,
  }
}
