import fs from "node:fs"
import path from "node:path"
import { resolvePaths } from "@opencode/ocx/paths"
import { EVAL_TASKS, findTask } from "@opencode/ocx/eval/corpus"
import { compareRuns, loadRuns, EVAL_RESULTS, runEval, type EvalRun } from "@opencode/ocx/eval/runner"
import { appendAudit } from "@opencode/ocx/security/audit-log"
import { OcxError } from "@opencode/ocx/util/errors"
import { ensureDir, safeRemove } from "@opencode/ocx/util/fs"
import { confirm, errorLine, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

export const list = ocxHandler(Ocx.eval.commands.list, async (input) => {
  if (input.json) return printJson(EVAL_TASKS.map(({ files, ...task }) => ({ ...task, files: Object.keys(files) })))
  heading("Evaluation tasks")
  for (const task of EVAL_TASKS) {
    line(`${task.id}  ${task.title}  (${Object.keys(task.files).length} files, ${task.test.join(" ")})`)
  }
})

export const inspect = ocxHandler(Ocx.eval.commands.inspect, async (input) => {
  const task = findTask(input.id)
  if (!task) throw new OcxError("eval-task", `unknown evaluation task: ${input.id}`, 2)
  if (input.json) return printJson(task)
  heading(task.title)
  field("ID", task.id)
  field("Version", task.version)
  field("Timeout", `${task.timeoutMs}ms`)
  field("Test", task.test.join(" "))
  line("")
  line("Prompt:")
  line(task.prompt)
  line("")
  line("Files:")
  for (const [file, content] of Object.entries(task.files)) {
    line(`--- ${file} ---`)
    line(content)
  }
})

export const run = ocxHandler(Ocx.eval.commands.run, async (input) => {
  const model = optional(input.model)
  if (!model) {
    throw new OcxError("eval-model", 'an explicit --model is required so no provider is chosen silently', 2)
  }
  const paths = resolvePaths()
  const run = await runEval({
    paths,
    model,
    taskIds: input.task,
    timeoutMs: optional(input.timeout),
    keep: input.keep,
    onProgress: (message) => errorLine(message),
  })
  appendAudit(paths, { event: "eval.run", runId: run.runId, model: run.model, passed: run.summary.passed, total: run.summary.total })
  if (input.json) return printJson(run)
  heading("Evaluation run")
  field("Model", run.model)
  field("Result", `${run.summary.passed}/${run.summary.total} passed (${run.summary.successRate}%)`)
  field("Average duration", `${run.summary.avgDurationMs}ms`)
  for (const task of run.tasks) {
    line(`  ${task.passed ? "PASS" : "FAIL"} ${task.task}  agent=${task.agentExitCode} test=${task.testExitCode ?? "n/a"} ${task.durationMs}ms`)
  }
  for (const note of run.notes) line(`  ${note}`)
})

export const compare = ocxHandler(Ocx.eval.commands.compare, async (input) => {
  const runs = loadRuns(resolvePaths())
  const comparison = compareRuns(runs)
  if (input.json) return printJson({ runs: runs.length, comparison })
  heading("Evaluation comparison")
  if (comparison.length === 0) return line('No evaluation runs recorded yet. Run "ocx eval run --model provider/model".')
  for (const item of comparison) {
    line(`${item.model}: ${item.successRate}% across ${item.tasks} task(s) in ${item.runs} run(s), average ${item.avgDurationMs}ms`)
  }
})

export const report = ocxHandler(Ocx.eval.commands.report, async (input) => {
  const runs = loadRuns(resolvePaths())
  const markdown = evalMarkdown(runs)
  const target = optional(input.file)
  if (target) {
    const resolved = path.resolve(target)
    ensureDir(path.dirname(resolved))
    fs.writeFileSync(resolved, markdown + "\n")
    if (input.json) return printJson({ file: resolved, runs: runs.length })
    return line(`Wrote ${resolved}`)
  }
  if (input.json) return printJson({ runs })
  line(markdown)
})

export const clean = ocxHandler(Ocx.eval.commands.clean, async (input) => {
  const paths = resolvePaths()
  if (!input.yes && !(await confirm("Delete recorded evaluation results and temporary workspaces?", false))) return
  const results = path.join(paths.eval, EVAL_RESULTS)
  if (fs.existsSync(results)) safeRemove(results, [paths.eval])
  const workspace = path.join(paths.tmp, "eval")
  if (fs.existsSync(workspace)) safeRemove(workspace, [paths.tmp])
  appendAudit(paths, { event: "eval.clean" })
  if (input.json) return printJson({ cleaned: true })
  line("Evaluation results and temporary workspaces removed.")
})

function evalMarkdown(runs: readonly EvalRun[]) {
  const lines = ["# OCX evaluation report", ""]
  lines.push(`- Generated: ${new Date().toISOString()}`)
  lines.push(`- Recorded runs: ${runs.length}`)
  if (runs.length === 0) {
    lines.push("", "No runs recorded.")
    return lines.join("\n")
  }
  lines.push("", "## Comparison", "", "| Model | Runs | Tasks | Passed | Success rate | Avg duration |", "| --- | --- | --- | --- | --- | --- |")
  for (const item of compareRuns(runs)) {
    lines.push(`| ${item.model} | ${item.runs} | ${item.tasks} | ${item.passed} | ${item.successRate}% | ${item.avgDurationMs}ms |`)
  }
  lines.push("", "## Runs", "")
  for (const run of runs) {
    lines.push(`### ${run.model} — ${run.startedAt}`, "")
    lines.push(`- OCX ${run.ocxVersion}, upstream ${run.upstreamVersion}, ${run.platform}`)
    lines.push(`- Result: ${run.summary.passed}/${run.summary.total} (${run.summary.successRate}%)`)
    lines.push(`- Run ID: ${run.runId}`)
    lines.push("")
    lines.push("| Task | Passed | Agent exit | Test exit | Duration | Tokens | Cost |", "| --- | --- | --- | --- | --- | --- | --- |")
    for (const task of run.tasks) {
      lines.push(
        `| ${task.task} | ${task.passed ? "yes" : "no"} | ${task.agentExitCode} | ${task.testExitCode ?? "n/a"} | ${task.durationMs}ms | ${
          task.tokens ? `${task.tokens.input}/${task.tokens.output}` : "not reported"
        } | ${task.costUsd === null ? "not reported" : `$${task.costUsd}`} |`,
      )
    }
    lines.push("")
  }
  return lines.join("\n")
}
