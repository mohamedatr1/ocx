import fs from "node:fs"
import path from "node:path"
import {
  addCheckpoint,
  advance,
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
import { resolvePaths } from "@opencode/ocx/paths"
import { OcxError } from "@opencode/ocx/util/errors"
import { heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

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
  const state = createWorkflow(input.task.join(" ").trim())
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  heading("Workflow started")
  line(`ID       ${state.id}`)
  line(`Phase    ${state.phase}`)
  line(`Task     ${state.task}`)
  line(`File     ${fileFor(state.id)}`)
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
  for (const summary of input.evidence ?? []) {
    state = recordEvidence(state, {
      kind: /test|spec|check/i.test(summary) ? "test" : "command",
      summary,
      command: summary,
      exitCode: optional(input.exitCode) ?? 0,
    })
  }
  if (input.reviewApproved) state = recordReview(state, { approved: true, findings: input.finding ?? [] })
  state = finishCheckpoint(state, input.checkpoint, "complete", optional(input.progress))
  const next = optional(input.phase)
  if (next) {
    if (next === "done") {
      const readiness = completionReadiness(state)
      if (!readiness.ready) throw new OcxError("workflow-evidence", `workflow cannot complete: ${readiness.reasons.join("; ")}`, 4)
    }
    state = advance(state, phase(next))
  }
  saveWorkflow(fileFor(state.id), state)
  if (input.json) return printJson(state)
  line(`Checkpoint ${input.checkpoint} completed in ${state.id}.`)
  if (next === "done") line("Completion evidence and review gate passed.")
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
