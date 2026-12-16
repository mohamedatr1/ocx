import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { loadConfig } from "@opencode/ocx/config"
import {
  addCheckpoint,
  advance,
  attachTaskGraph,
  cancelWorkflow,
  completionReadiness,
  createWorkflow,
  finishCheckpoint,
  recordEvidence,
  recordReview,
  loadWorkflow,
  ownershipConflicts,
  resumeWorkflow,
  saveWorkflow,
  WORKFLOW_PHASES,
  type WorkflowPhase,
  type WorkflowState,
} from "@opencode/ocx/workflow/state"
import { blockTask, cancelTask, completeTask, createTaskGraph, failTask, startTask, taskGraphReadiness, type TaskEvidence, type TaskInput } from "@opencode/ocx/workflow/task-graph"
import { EffectJournal, idempotencyKey } from "@opencode/ocx/workflow/effects"
import { resolvePaths } from "@opencode/ocx/paths"
import { codexCliAdapter } from "@opencode/ocx/ports/process-agent"
import { runWorkflow } from "@opencode/ocx/workflow/runner"
import { memoryProject, openMemory } from "@opencode/ocx/memory/store"
import { observeOutcome } from "@opencode/ocx/memory/observe"
import { appendAudit } from "@opencode/ocx/security/audit-log"
import { AuthorizedExecutor, Authorizer } from "@opencode/ocx/security/authorization"
import { destructiveAction, requireDestructiveApproval } from "@opencode/ocx/security/approval"
import { OcxError } from "@opencode/ocx/util/errors"
import { safeEnvironment, run as runProcess } from "@opencode/ocx/util/process"
import { git } from "@opencode/ocx/util/git"
import { heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"


async function treeIdentity(root: string) {
  const hash = crypto.createHash("sha256")
  const head = await git(root, ["rev-parse", "HEAD"])
  hash.update(head.code === 0 ? head.stdout : `not-git:${path.resolve(root)}`)
  const status = await git(root, ["status", "--porcelain=v1", "-z"])
  hash.update(status.stdout)
  const diff = await git(root, ["diff", "--binary", "--no-color"])
  hash.update(diff.stdout)
  // Untracked file contents are not covered by git diff. Include bounded content
  // so a verification result cannot be reused after an untracked edit.
  const untracked = await git(root, ["ls-files", "-z", "--others", "--exclude-standard"])
  let bytes = 0
  for (const file of untracked.stdout.split("\0").filter(Boolean).slice(0, 1_000)) {
    try {
      const content = fs.readFileSync(path.resolve(root, file))
      bytes += content.byteLength
      if (bytes > 16 * 1024 * 1024) break
      hash.update(file).update(content)
    } catch {}
  }
  return hash.digest("hex")
}

async function executeEvidence(command: string, root: string, timeoutMs: number, treeId: string, executor?: AuthorizedExecutor) {
  const shell = process.platform === "win32"
    ? { file: process.env.COMSPEC ?? "cmd.exe", args: ["/d", "/s", "/c", command] }
    : { file: "sh", args: ["-c", command] }
  const result = executor
    ? await executor.exec(shell.file, shell.args, { cwd: root, timeoutMs, maxOutputBytes: 1_000_000, env: safeEnvironment() })
    : await runProcess(shell.file, shell.args, { cwd: root, timeoutMs, maxOutputBytes: 1_000_000, env: safeEnvironment() })
  const digest = crypto.createHash("sha256").update(result.stdout).update(result.stderr).digest("hex")
  return {
    kind: /test|spec|check|lint|typecheck/i.test(command) ? "test" as const : "command" as const,
    summary: command,
    command,
    exitCode: result.code,
    outputDigest: digest,
    treeId,
    durationMs: result.durationMs,
  }
}

async function observeCompletedWorkflow(state: WorkflowState) {
  const paths = resolvePaths()
  const config = await loadConfig(paths)
  if (!config.config.memory.enabled) return
  const memory = openMemory(paths)
  try {
    const project = await memoryProject(memory.db, process.cwd())
    const proposals = observeOutcome(memory.db, project.id, {
      outcome: "success",
      task: state.task,
      files: [...new Set(state.checkpoints.flatMap((checkpoint) => checkpoint.files))],
      commands: (state.evidence ?? []).filter((item) => item.command).map((item) => ({ command: item.command!, exitCode: item.exitCode ?? 1 })),
      evidence: `tree:${state.lastEvidenceTree ?? "unknown"}; workflow:${state.id}`,
      commit: state.lastEvidenceTree,
    })
    if (proposals.length > 0) line(`Recorded ${proposals.length} review-only memory proposal(s).`)
  } catch (error) {
    line(`Workflow completed; memory observation skipped: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    memory.db.close()
  }
}

function directory() {
  const dir = path.join(resolvePaths().state, "workflows")
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function fileFor(id: string) {
  if (!/^wf_[A-Za-z0-9]+$/.test(id)) throw new OcxError("workflow-id", `invalid workflow id: ${id}`, 2)
  return path.join(directory(), `${id}.json`)
}

function load(id: string) {
  const state = loadWorkflow(fileFor(id))
  if (!state) throw new OcxError("workflow-not-found", `workflow not found: ${id}`, 3)
  return state
}

function phase(value: string): WorkflowPhase {
  if (!WORKFLOW_PHASES.includes(value as WorkflowPhase)) throw new OcxError("workflow-phase", `phase must be one of ${WORKFLOW_PHASES.join(", ")}`, 2)
  return value as WorkflowPhase
}

export const start = ocxHandler(Ocx.workflow.commands.start, async (input) => {
  let state = createWorkflow(input.task.join(" ").trim())
  const plan = optional(input.plan)
  if (plan) {
    let parsed: unknown
    try {
      parsed = JSON.parse(fs.readFileSync(path.resolve(plan), "utf8"))
    } catch {
      throw new OcxError("workflow-plan", `could not read task graph: ${plan}`, 2)
    }
    const tasks = Array.isArray(parsed) ? parsed : (parsed as { tasks?: unknown }).tasks
    if (!Array.isArray(tasks)) throw new OcxError("workflow-plan", "task graph must be an array or { tasks: [...] }", 2)
    state = attachTaskGraph(state, createTaskGraph(tasks as TaskInput[]))
  }
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  heading("Workflow started")
  line(`ID       ${state.id}`)
  line(`Phase    ${state.phase}`)
  line(`Task     ${state.task}`)
  line(`File     ${fileFor(state.id)}`)
})

export const task = ocxHandler(Ocx.workflow.commands.task, async (input) => {
  let state = load(input.id)
  if (!state.graph) throw new OcxError("workflow-task", "workflow has no attached task graph; start it with --plan", 4)
  const root = process.cwd()
  const tree = await treeIdentity(root)
  const timeoutMs = (await loadConfig(resolvePaths())).config.quality.timeoutMs
  const task = state.graph.tasks.find((item) => item.id === input.task)
  if (!task) throw new OcxError("workflow-task", `unknown task: ${input.task}`, 2)
  const progress = optional(input.progress)
  let graph = state.graph
  if (input.action === "start") graph = startTask(graph, input.task)
  else if (input.action === "verify") {
    if ((input.command ?? []).length === 0) throw new OcxError("workflow-task", "verify requires at least one --command", 2)
    const evidence: Omit<TaskEvidence, "at">[] = []
    const journal = EffectJournal.open(path.join(resolvePaths().state, "effects", "workflow.json"))
    const paths = resolvePaths()
    const authorizer = new Authorizer(
      [{ capability: "exec", resource: "*", effect: "allow" }, { capability: "read", resource: "*", effect: "allow" }],
      { audit: (event) => appendAudit(paths, { event: "security.authorized", ...event }) },
    )
    const executor = new AuthorizedExecutor({ root, authorizer, sandbox: input.sandbox })
    for (const summary of input.command ?? []) {
      const key = idempotencyKey({ workflow: state.id, task: input.task, tree, command: summary })
      const claim = journal.claim(key)
      if (claim === "duplicate") {
        const existing = journal.get(key)
        if (existing?.status !== "completed") throw new OcxError("workflow-effect", `unresolved effect claim for ${summary}; inspect the effect journal`, 4)
        evidence.push({ command: summary, exitCode: 0, treeId: tree })
        continue
      }
      const [command, ...args] = summary.trim().split(/\s+/)
      const destructive = destructiveAction(command ?? summary, args)
      if (destructive) requireDestructiveApproval(destructive, input.approveDestructive)
      const result = await executeEvidence(summary, root, timeoutMs, tree, executor)
      state = recordEvidence(state, result)
      evidence.push({ command: summary, exitCode: result.exitCode ?? 1, treeId: tree })
      if ((result.exitCode ?? 1) === 0) journal.complete(key, result.outputDigest)
      else journal.release(key)
    }
    graph = completeTask(graph, input.task, { status: "verified", progress, evidence })
  } else if (input.action === "complete") graph = completeTask(graph, input.task, { status: "complete", progress, limitations: input.limitation ?? [] })
  else if (input.action === "fail") graph = failTask(graph, input.task, progress ?? "task failed")
  else if (input.action === "block") graph = blockTask(graph, input.task, progress ?? "task blocked")
  else if (input.action === "cancel") graph = cancelTask(graph, input.task, progress ?? "task cancelled")
  else throw new OcxError("workflow-task", "action must be start, verify, complete, fail, block or cancel", 2)
  state = { ...state, graph, updatedAt: new Date().toISOString() }
  saveWorkflow(fileFor(state.id), state)
  const readiness = taskGraphReadiness(graph)
  if (input.json) return printJson({ workflow: state.id, task: graph.tasks.find((item) => item.id === input.task), readiness })
  line(`Task ${input.task}: ${graph.tasks.find((item) => item.id === input.task)?.status}`)
  line("Graph ready: " + (readiness.ready ? "yes" : "no (" + readiness.reasons.join("; ") + ")"))
})

export const list = ocxHandler(Ocx.workflow.commands.list, async (input) => {
  const states: WorkflowState[] = []
  for (const name of fs.readdirSync(directory()).filter((file) => file.endsWith(".json"))) {
    const state = loadWorkflow(path.join(directory(), name))
    if (state) states.push(state)
  }
  states.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  if (input.json) return printJson({ workflows: states })
  heading("Workflows")
  if (states.length === 0) return line("No workflows.")
  for (const state of states) line(`${state.id}  ${state.phase.padEnd(10)} ${state.cancelled ? "cancelled" : "active"}  ${state.task}`)
})

export const status = ocxHandler(Ocx.workflow.commands.status, async (input) => {
  const state = load(input.id)
  if (input.json) return printJson(state)
  heading(`Workflow ${state.id}`)
  line(`Phase      ${state.phase}`)
  line(`Cancelled  ${state.cancelled}`)
  line(`Task       ${state.task}`)
  for (const checkpoint of state.checkpoints) line(`  ${checkpoint.id}  ${checkpoint.phase}  ${checkpoint.status}  ${checkpoint.agent}  ${checkpoint.progress}`)
  if (state.graph) {
    line("Task graph:")
    for (const task of state.graph.tasks) line(`  ${task.id}  ${task.status.padEnd(11)} ${task.title}${task.lastError ? `  (${task.lastError})` : ""}`)
  }
  const readiness = completionReadiness(state)
  line(`Completion  ${readiness.ready ? "ready" : `blocked: ${readiness.reasons.join("; ")}`}`)
})

export const checkpoint = ocxHandler(Ocx.workflow.commands.checkpoint, async (input) => {
  let state = load(input.id)
  const claims = state.checkpoints
    .filter((checkpoint) => checkpoint.status === "running")
    .flatMap((checkpoint) => checkpoint.files.map((file) => ({ agent: checkpoint.agent, file, mode: "write" as const })))
  const requested = [...(input.file ?? [])].map((file) => ({ agent: input.agent, file, mode: "write" as const }))
  const conflicts = ownershipConflicts([...claims, ...requested])
  if (conflicts.length > 0) {
    throw new OcxError("workflow-ownership", `file ownership conflict: ${conflicts.map((item) => `${item.file} (${item.agents.join(", ")})`).join("; ")}`, 4)
  }
  state = addCheckpoint(state, { phase: phase(input.phase), agent: input.agent, files: [...(input.file ?? [])], progress: optional(input.progress) })
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  line(`Checkpoint ${state.checkpoints.at(-1)?.id} added to ${state.id}.`)
})

export const done = ocxHandler(Ocx.workflow.commands.done, async (input) => {
  let state = load(input.id)
  const root = process.cwd()
  const tree = await treeIdentity(root)
  const timeoutMs = (await loadConfig(resolvePaths())).config.quality.timeoutMs
  for (const summary of input.evidence ?? []) {
    const result = await executeEvidence(summary, root, timeoutMs, tree)
    state = recordEvidence(state, result)
    if (result.exitCode !== 0) line(`Evidence failed (${result.exitCode}): ${summary}`)
  }
  if (input.reviewApproved) state = recordReview(state, { approved: true, findings: input.finding ?? [], treeId: tree })
  state = finishCheckpoint(state, input.checkpoint, "complete", optional(input.progress))
  const next = optional(input.phase)
  if (next) {
    if (next === "done") {
      const currentTree = await treeIdentity(root)
      if (!state.lastEvidenceTree || state.lastEvidenceTree !== currentTree) {
        throw new OcxError("workflow-evidence", "completion blocked: the code tree changed after the recorded evidence", 4)
      }
      const readiness = completionReadiness(state)
      if (!readiness.ready) throw new OcxError("workflow-evidence", `workflow cannot complete: ${readiness.reasons.join("; ")}`, 4)
    }
    state = advance(state, phase(next))
  }
  saveWorkflow(fileFor(state.id), state)
  if (next === "done") await observeCompletedWorkflow(state)
  if (input.json) return printJson(state)
  line(`Checkpoint ${input.checkpoint} completed in ${state.id}.`)
  if (next === "done") line("Completion evidence and review gate passed.")
})

export const run = ocxHandler(Ocx.workflow.commands.run, async (input) => {
  if (!input.yes) throw new OcxError("workflow-run", "refusing to start an external agent without --yes", 4)
  if (input.agent !== "codex") throw new OcxError("workflow-run", `unsupported agent adapter: ${input.agent}`, 2)
  let state = load(input.id)
  const controller = new AbortController()
  const onSignal = () => controller.abort()
  process.once("SIGINT", onSignal)
  try {
    const result = await runWorkflow(
      codexCliAdapter(),
      state,
      { task: state.task, directory: process.cwd(), context: input.file?.join("\n") },
      { files: input.file, maxAttempts: input.maxAttempts, signal: controller.signal, approveDestructive: input.approveDestructive },
    )
    state = result.state
    saveWorkflow(fileFor(state.id), state)
    if (input.json) return printJson({ workflow: state, outcome: result.outcome, attempts: result.attempts })
    line(`Workflow ${state.id}: ${result.outcome} after ${result.attempts} attempt(s).`)
    const last = [...result.events].reverse().find((event) => event.type === "text")
    if (last?.type === "text") line(last.text)
    if (result.outcome !== "succeeded") process.exitCode = 1
  } finally {
    process.removeListener("SIGINT", onSignal)
  }
})

export const integrate = ocxHandler(Ocx.workflow.commands.integrate, async (input) => {
  let state = load(input.id)
  const result = optional(input.result)
  if (result) {
    const target = path.join(directory(), `${state.id}-${input.checkpoint}.result.txt`)
    fs.writeFileSync(target, result + "\n", { mode: 0o600 })
  }
  state = finishCheckpoint(state, input.checkpoint, "complete", result ? `integrated: ${result.slice(0, 300)}` : "integrated")
  state = advance(state, "review")
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  line(`Integrated ${input.checkpoint} into ${state.id}; phase ${state.phase}.`)
})

export const cancel = ocxHandler(Ocx.workflow.commands.cancel, async (input) => {
  let state = load(input.id)
  state = cancelWorkflow(state)
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  line(`Workflow ${state.id} cancelled.`)
})

export const resume = ocxHandler(Ocx.workflow.commands.resume, async (input) => {
  let state = load(input.id)
  state = resumeWorkflow(state, phase(input.phase))
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  line(`Workflow ${state.id} resumed at ${state.phase}.`)
})
