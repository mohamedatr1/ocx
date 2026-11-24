export type AgentMetrics = {
  readonly tokens: { input: number; output: number } | null
  readonly costUsd: number | null
}

// Parse only explicit numeric fields from the known run JSON event stream. Missing or
// non-numeric values stay null; this never estimates usage.
export function parseAgentMetrics(output: string): AgentMetrics {
  let inputTokens = 0
  let outputTokens = 0
  let cost = 0
  let sawTokens = false
  let sawCost = false
  for (const line of output.split(/\r?\n/)) {
    if (!line.trim().startsWith("{")) continue
    let value: Record<string, unknown>
    try {
      value = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    const part = typeof value.part === "object" && value.part !== null ? (value.part as Record<string, unknown>) : undefined
    const message = typeof value.message === "object" && value.message !== null ? (value.message as Record<string, unknown>) : undefined
    const usage = (value.tokens ?? part?.tokens ?? message?.tokens) as Record<string, unknown> | undefined
    if (usage && typeof usage.input === "number" && typeof usage.output === "number") {
      inputTokens += usage.input
      outputTokens += usage.output
      sawTokens = true
    }
    const candidate = value.cost ?? part?.cost ?? message?.cost
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      cost += candidate
      sawCost = true
    }
  }
  return {
    tokens: sawTokens ? { input: inputTokens, output: outputTokens } : null,
    costUsd: sawCost ? Math.round(cost * 1_000_000) / 1_000_000 : null,
  }
}
