import type { OcxPaths } from "../paths.js"
import { runSelf } from "../util/self.js"
import { writeJson } from "../util/self.js"
import { parseAgentMetrics } from "../util/agent-output.js"
import { benchmarkPath, loadBenchmarks, type BenchmarkRecord } from "./recommend.js"

export type BenchmarkOptions = {
  readonly paths: OcxPaths
  readonly models: readonly string[]
  readonly runs: number
  readonly timeoutMs: number
  readonly prompt?: string
}

export type BenchmarkResult = {
  readonly model: string
  readonly runs: number
  readonly successes: number
  readonly avgLatencyMs: number | null
  readonly samples: { latencyMs: number; exitCode: number; output: string }[]
  readonly tokens: { input: number; output: number } | null
  readonly costUsd: number | null
  readonly notes: string[]
}

export async function benchmarkModels(options: BenchmarkOptions): Promise<BenchmarkResult[]> {
  const prompt = options.prompt ?? "Reply with exactly the word OK and nothing else."
  const results: BenchmarkResult[] = []
  for (const model of options.models) {
    const samples: BenchmarkResult["samples"] = []
    const notes: string[] = []
    let inputTokens = 0
    let outputTokens = 0
    let cost = 0
    let sawTokens = false
    let sawCost = false
    for (let runIndex = 0; runIndex < Math.max(1, options.runs); runIndex++) {
      const result = await runSelf(
        ["run", "--model", model, "--format", "json", "--", prompt],
        { timeoutMs: options.timeoutMs, maxOutputBytes: 2 * 1024 * 1024 },
      )
      samples.push({ latencyMs: result.durationMs, exitCode: result.code, output: result.stdout.slice(0, 2_000) })
      const metrics = parseAgentMetrics(result.stdout)
      if (metrics.tokens) {
        inputTokens += metrics.tokens.input
        outputTokens += metrics.tokens.output
        sawTokens = true
      }
      if (metrics.costUsd !== null) {
        cost += metrics.costUsd
        sawCost = true
      }
      if (result.timedOut) notes.push("a run timed out")
      if (result.code !== 0) notes.push(`a run exited with code ${result.code}: ${result.stderr.slice(0, 400)}`)
    }
    const successes = samples.filter((sample) => sample.exitCode === 0 && /OK\b/i.test(sample.output)).length
    const latencies = samples.filter((sample) => sample.exitCode === 0).map((sample) => sample.latencyMs)
    results.push({
      model,
      runs: samples.length,
      successes,
      avgLatencyMs: latencies.length > 0 ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length) : null,
      samples,
      tokens: sawTokens ? { input: inputTokens, output: outputTokens } : null,
      costUsd: sawCost ? Math.round(cost * 1_000_000) / 1_000_000 : null,
      notes: [...new Set(notes)],
    })
  }
  saveBenchmarks(options.paths, results)
  return results
}

export function saveBenchmarks(paths: OcxPaths, results: readonly BenchmarkResult[]) {
  const existing = new Map(loadBenchmarks(paths).map((record) => [record.model, record]))
  for (const result of results) {
    existing.set(result.model, {
      model: result.model,
      runs: result.runs,
      successes: result.successes,
      avgLatencyMs: result.avgLatencyMs,
      updatedAt: new Date().toISOString(),
      source: "measured",
      tokens: result.tokens,
      costUsd: result.costUsd,
    } satisfies BenchmarkRecord)
  }
  writeJson(benchmarkPath(paths), [...existing.values()])
}
