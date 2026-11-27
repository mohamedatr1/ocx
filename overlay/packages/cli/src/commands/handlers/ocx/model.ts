import fs from "node:fs"
import path from "node:path"
import { Effect, Result } from "effect"
import { OpenCode } from "@opencode/client"
import { Service } from "@opencode/client/effect/service"
import { bundledSnapshotText, decodeSnapshot } from "@opencode/core/models-dev"
import { loadConfig } from "@opencode/ocx/config"
import { benchmarkModels } from "@opencode/ocx/models/bench"
import { loadBenchmarks, recommendModels, TASK_CATEGORIES, type ModelInfo, type TaskCategory } from "@opencode/ocx/models/recommend"
import { routeModel } from "@opencode/ocx/models/router"
import { resolvePaths } from "@opencode/ocx/paths"
import { color, errorLine, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { ServerConnection } from "../../../services/server-connection"
import { waitForPlugins } from "../../../services/plugin-startup"
import { Runtime } from "../../../framework/runtime"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

function modelsFor(cwd: string) {
  return Effect.gen(function* () {
    const server = yield* ServerConnection.resolve()
    const client = OpenCode.make({ baseUrl: server.endpoint.url, headers: Service.headers(server.endpoint) })
    yield* waitForPlugins(client, cwd)
    const response = yield* Effect.promise(() => client.model.list({ location: { directory: cwd } }))
    return response.data.map(toInfo)
  })
}

function catalogModels() {
  return Effect.gen(function* () {
    const snapshots = yield* decodeSnapshot(bundledSnapshotText, false, false)
    return snapshots.flatMap((snapshot) =>
      snapshot.models.map((model) => toInfo({ ...model, providerID: model.providerID || snapshot.info.id })),
    )
  })
}

function modelsWithFallback(cwd: string) {
  return Effect.gen(function* () {
    const live = yield* Effect.result(modelsFor(cwd))
    if (Result.isSuccess(live)) return { models: live.success, source: "live" as const, note: undefined }
    const catalog = yield* catalogModels()
    return {
      models: catalog,
      source: "catalog" as const,
      note: "live model availability could not be loaded; using the bundled models.dev catalog. Availability is not confirmed.",
    }
  })
}

function toInfo(model: {
  id: string
  providerID: string
  name: string
  status?: string
  enabled?: boolean
  limit?: { context?: number; output?: number }
  cost?: ModelInfo["cost"]
  capabilities?: { tools?: boolean; input?: readonly string[]; output?: readonly string[] }
  variants?: readonly { id: string }[]
  time?: { released?: number }
}): ModelInfo {
  return {
    id: model.id,
    providerID: model.providerID,
    name: model.name,
    status: model.status,
    enabled: model.enabled,
    limit: model.limit,
    cost: model.cost,
    capabilities: {
      tools: model.capabilities?.tools ?? false,
      reasoning: Array.isArray(model.variants) && model.variants.some((variant) => /reason|think/i.test(String(variant.id))),
      input: model.capabilities?.input,
      output: model.capabilities?.output,
    },
    variants: model.variants?.map((variant) => String(variant.id)),
    time: model.time,
  }
}

export const list = Runtime.handler(
  Ocx.model.commands.list,
  Effect.fn("cli.ocx.model.list")(function* (input) {
    const result = yield* modelsWithFallback(process.cwd())
    if (result.note) errorLine(result.note)
    if (input.json) return printJson({ source: result.source, models: result.models })
    heading("Available models")
    for (const model of result.models) {
      const context = model.limit?.context ? `${Math.round(model.limit.context / 1000)}k` : "?"
      const cost = model.cost?.[0]?.input !== undefined ? `$${model.cost[0].input}/M in` : "cost unknown"
      line(`${model.providerID}/${model.id}  ${context} context  ${cost}${model.capabilities?.tools ? "  tools" : ""}`)
    }
    if (result.source === "catalog") line(color.dim(result.note ?? ""))
  }),
)

export const recommend = Runtime.handler(
  Ocx.model.commands.recommend,
  Effect.fn("cli.ocx.model.recommend")(function* (input) {
    const result = yield* modelsWithFallback(process.cwd())
    if (result.note) errorLine(result.note)
    const paths = resolvePaths()
    const config = (yield* Effect.promise(() => loadConfig(paths))).config
    const recommendations = recommendModels(result.models, input.task as TaskCategory, {
      profiles: config.models.profiles,
      benchmarks: loadBenchmarks(paths),
      limit: input.limit,
    })
    if (input.json) return printJson({ task: input.task, source: result.source, note: result.note, recommendations, costBasis: "metadata-estimate" })
    heading(`Model recommendations: ${input.task}`)
    for (const recommendation of recommendations) {
      line(color.bold(`${recommendation.model}`) + `  score ${recommendation.score}`)
      line(`  ${recommendation.reasons.join("; ")}`)
      if (recommendation.estimatedCostUsd !== null) {
        line(color.dim(`  estimated cost for 25k input + 2k output: $${recommendation.estimatedCostUsd} (metadata estimate, not measured)`))
      }
    }
    line("")
    line(color.dim("Recommendations are based on catalog metadata and recorded OCX benchmarks, not marketing claims."))
    line(color.dim("Automatic switching is off unless you explicitly enable it."))
  }),
)

export const route = Runtime.handler(
  Ocx.model.commands.route,
  Effect.fn("cli.ocx.model.route")(function* (input) {
    const result = yield* modelsWithFallback(process.cwd())
    if (result.note) errorLine(result.note)
    const paths = resolvePaths()
    const config = (yield* Effect.promise(() => loadConfig(paths))).config
    const minSuccess = optional(input.minSuccess)
    const minSuccessRate = minSuccess === undefined ? undefined : Number(minSuccess)
    if (minSuccessRate !== undefined && (!Number.isFinite(minSuccessRate) || minSuccessRate < 0 || minSuccessRate > 1)) {
      throw new Error("--min-success must be between 0 and 1")
    }
    const decision = routeModel(result.models, input.task as TaskCategory, {
      profiles: config.models.profiles,
      benchmarks: loadBenchmarks(paths),
      allowedProviders: [...input.allow],
      blockedProviders: [...input.block],
      override: optional(input.override),
      limit: input.limit,
      minSuccessRate,
    })
    if (input.apply && !config.models.autoSwitch && !input.force) {
      throw new Error("model routing is disabled; enable models.autoSwitch or pass --force")
    }
    if (input.apply && minSuccessRate === undefined && !input.force) {
      throw new Error("a quality gate is required before applying a route; pass --min-success or --force")
    }
    if (input.apply) {
      const target = path.join(paths.data, "router-policy.json")
      const primary = decision.primary
      if (!primary) throw new Error("no eligible model to apply")
      const [providerID, ...rest] = primary.model.split("/")
      const info = result.models.find((model) => `${model.providerID}/${model.id}` === primary.model)
      const price = info?.cost?.find((entry) => !entry.tier) ?? info?.cost?.[0]
      fs.mkdirSync(paths.data, { recursive: true })
      fs.writeFileSync(target, JSON.stringify({
        providerID,
        id: rest.join("/"),
        task: input.task,
        appliedAt: new Date().toISOString(),
        inputCostPerMillion: typeof price?.input === "number" ? price.input : undefined,
        outputCostPerMillion: typeof price?.output === "number" ? price.output : undefined,
      }, null, 2) + "\n")
      if (input.json) return printJson({ source: result.source, note: result.note, decision, applied: target })
      line(`Applied route ${primary.model} for ${input.task}.`)
    }
    if (input.clear) {
      fs.rmSync(path.join(paths.data, "router-policy.json"), { force: true })
      if (input.json) return printJson({ cleared: true })
      return line("Router policy cleared.")
    }
    if (input.json) return printJson({ source: result.source, note: result.note, decision })
    heading(`Model route: ${decision.task}`)
    if (decision.primary) line(color.bold(decision.primary.model) + `  score ${decision.primary.score}`)
    else line("No eligible model.")
    if (decision.fallback) line(`fallback: ${decision.fallback.model}`)
    for (const reason of decision.explanation) line(color.dim(`  ${reason}`))
    for (const limitation of decision.limitations) line(color.dim(`  limitation: ${limitation}`))
  }),
)

export const profiles = ocxHandler(Ocx.model.commands.profiles, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  if (input.json) return printJson(config.models)
  heading("Model profiles")
  field("Automatic switching", String(config.models.autoSwitch))
  const entries = Object.entries(config.models.profiles)
  if (entries.length === 0) return line("No task profiles configured.")
  for (const [task, models] of entries) line(`  ${task}: ${models.join(", ")}`)
  line("")
  line(`Known task categories: ${TASK_CATEGORIES.join(", ")}`)
})

export const benchmark = Runtime.handler(
  Ocx.model.commands.benchmark,
  Effect.fn("cli.ocx.model.benchmark")(function* (input) {
    const paths = resolvePaths()
    const result = yield* modelsWithFallback(process.cwd())
    if (result.note) errorLine(result.note)
    const available = result.models.filter((model) => model.enabled !== false).map((model) => `${model.providerID}/${model.id}`)
    const models = input.model.length > 0 ? input.model : result.source === "live" ? available.slice(0, 3) : []
    if (models.length === 0) {
      line("Live model availability is unavailable; pass explicit --model values to benchmark.")
      process.exitCode = 3
      return
    }
    const results = yield* Effect.promise(() =>
      benchmarkModels({ paths, models, runs: Math.max(1, input.runs), timeoutMs: input.timeout }),
    )
    if (input.json) return printJson(results)
    heading("Model benchmark")
    for (const result of results) {
      line(`${result.model}: ${result.successes}/${result.runs} successful, average ${result.avgLatencyMs ?? "n/a"}ms`)
      for (const note of result.notes) line(color.dim(`  ${note}`))
    }
    line("")
    line(color.dim("Measured by spawning a trivial OCX run per sample. Token/cost data is not recorded unless the provider returns it."))
  }),
)

export const config = ocxHandler(Ocx.model.commands.config, async (input) => {
  const paths = resolvePaths()
  const loaded = await loadConfig(paths)
  const value = {
    autoSwitch: loaded.config.models.autoSwitch,
    profiles: loaded.config.models.profiles,
    benchmarks: loadBenchmarks(paths),
  }
  if (input.json) return printJson(value)
  heading("Model routing configuration")
  field("Automatic switching", String(value.autoSwitch))
  for (const [task, models] of Object.entries(value.profiles)) line(`  ${task}: ${models.join(", ")}`)
  field("Recorded benchmarks", String(value.benchmarks.length))
})
