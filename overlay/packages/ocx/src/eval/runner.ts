import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { ensureDir, ensurePrivateTempDir } from "../util/fs.js"
import { run } from "../util/process.js"
import { runSelf, readJson, writeJson } from "../util/self.js"
import { parseAgentMetrics } from "../util/agent-output.js"
import { OCX_VERSION, OCX_UPSTREAM_VERSION } from "../version.js"
import { EVAL_TASKS, findTask, type EvalTask } from "./corpus.js"

export type EvalTaskResult = {
  readonly task: string
  readonly title: string
  readonly model: string
  readonly passed: boolean
  readonly agentExitCode: number
  readonly testExitCode: number | null
  readonly durationMs: number
  readonly timedOut: boolean
  readonly tokens: { input: number; output: number } | null
  readonly costUsd: number | null
  readonly outputTail: string
  readonly notes: string[]
}

export type EvalRun = {
  readonly format: "ocx-eval-run"
  readonly version: 1
  readonly runId: string
  readonly startedAt: string
  readonly finishedAt: string
  readonly model: string
  readonly ocxVersion: string
  readonly upstreamVersion: string
  readonly platform: string
  readonly tasks: EvalTaskResult[]
  readonly summary: { total: number; passed: number; successRate: number; avgDurationMs: number }
  readonly notes: string[]
}

export type RunEvalOptions = {
  readonly paths: OcxPaths
  readonly model: string
  readonly taskIds?: readonly string[]
  readonly timeoutMs?: number
  readonly keep?: boolean
  readonly agentCommand?: readonly string[]
  readonly onProgress?: (message: string) => void
}

export const EVAL_RESULTS = "results.json"

export async function runEval(options: RunEvalOptions): Promise<EvalRun> {
  const tasks = options.taskIds?.length ? options.taskIds.map((id) => {
    const task = findTask(id)
    if (!task) throw new OcxError("eval-task", `unknown evaluation task: ${id}`, 2)
    return task
  }) : EVAL_TASKS
  const startedAt = new Date().toISOString()
  const started = performance.now()
  const results: EvalTaskResult[] = []
  const notes: string[] = []
  for (const task of tasks) {
    options.onProgress?.(`running ${task.id} with ${options.model}`)
    const result = await runTask(task, options)
    results.push(result)
    if (result.notes.length > 0) notes.push(...result.notes.map((note) => `${task.id}: ${note}`))
  }
  const passed = results.filter((result) => result.passed).length
  const run: EvalRun = {
    format: "ocx-eval-run",
    version: 1,
    runId: `eval_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    model: options.model,
    ocxVersion: OCX_VERSION,
    upstreamVersion: process.env.OCX_UPSTREAM_VERSION ?? OCX_UPSTREAM_VERSION,
    platform: `${process.platform}/${process.arch}`,
    tasks: results,
    summary: {
      total: results.length,
      passed,
      successRate: results.length === 0 ? 0 : Math.round((passed / results.length) * 1000) / 10,
      avgDurationMs: results.length === 0 ? 0 : Math.round(results.reduce((sum, item) => sum + item.durationMs, 0) / results.length),
    },
    notes: [...new Set(notes)],
  }
  saveRun(options.paths, run)
  options.onProgress?.(`completed in ${Math.round(performance.now() - started)}ms`)
  return run
}

async function runTask(task: EvalTask, options: RunEvalOptions): Promise<EvalTaskResult> {
  ensurePrivateTempDir(options.paths.tmp)
  const workspace = path.join(options.paths.tmp, "eval", `${task.id}-${process.pid}-${Date.now()}`)
  ensurePrivateTempDir(workspace)
  for (const [file, content] of Object.entries(task.files)) {
    const target = path.join(workspace, file)
    ensureDir(path.dirname(target))
    fs.writeFileSync(target, content)
  }
  const started = performance.now()
  const timeoutMs = options.timeoutMs ?? task.timeoutMs
  const agent = options.agentCommand
    ? await run(options.agentCommand[0] ?? "bun", [...options.agentCommand.slice(1), task.prompt], { cwd: workspace, timeoutMs })
    : await runSelf(["run", "--model", options.model, "--format", "json", "--", task.prompt], { cwd: workspace, timeoutMs })
  const test = await run(task.test[0] ?? "bun", task.test.slice(1), { cwd: workspace, timeoutMs })
  const notes: string[] = []
  if (agent.timedOut) notes.push("agent timed out")
  if (agent.truncated) notes.push("agent output was truncated")
  const passed = agent.code === 0 && test.code === 0
  const metrics = parseAgentMetrics(agent.stdout)
  if (!metrics.tokens) notes.push("token usage was not present in the agent output")
  if (!options.keep) {
    try {
      fs.rmSync(workspace, { recursive: true, force: true })
    } catch {
      notes.push(`could not remove workspace: ${workspace}`)
    }
  } else {
    notes.push(`workspace kept at ${workspace}`)
  }
  return {
    task: task.id,
    title: task.title,
    model: options.model,
    passed,
    agentExitCode: agent.code,
    testExitCode: test.code,
    durationMs: Math.round(performance.now() - started),
    timedOut: agent.timedOut,
    tokens: metrics.tokens,
    costUsd: metrics.costUsd,
    outputTail: (agent.stderr.trim() || agent.stdout.trim()).slice(-2_000),
    notes,
  }
}

export function saveRun(paths: OcxPaths, run: EvalRun) {
  const file = path.join(paths.eval, EVAL_RESULTS)
  const existing = readJson<{ runs?: EvalRun[] }>(file, {})
  const runs = Array.isArray(existing.runs) ? existing.runs : []
  runs.push(run)
  writeJson(file, { format: "ocx-eval-results", version: 1, runs: runs.slice(-50) })
}

export function loadRuns(paths: OcxPaths): EvalRun[] {
  const value = readJson<{ runs?: EvalRun[] }>(path.join(paths.eval, EVAL_RESULTS), {})
  return Array.isArray(value.runs) ? value.runs : []
}

export function compareRuns(runs: readonly EvalRun[]) {
  const byModel = new Map<string, { model: string; runs: number; tasks: number; passed: number; avgDurationMs: number }>()
  for (const run of runs) {
    const current = byModel.get(run.model) ?? { model: run.model, runs: 0, tasks: 0, passed: 0, avgDurationMs: 0 }
    current.runs++
    current.tasks += run.tasks.length
    current.passed += run.summary.passed
    current.avgDurationMs += run.summary.avgDurationMs
    byModel.set(run.model, current)
  }
  return [...byModel.values()]
    .map((item) => ({
      ...item,
      successRate: item.tasks === 0 ? 0 : Math.round((item.passed / item.tasks) * 1000) / 10,
      avgDurationMs: item.runs === 0 ? 0 : Math.round(item.avgDurationMs / item.runs),
    }))
    .toSorted((a, b) => b.successRate - a.successRate)
}
