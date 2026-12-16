import fs from "node:fs"
import path from "node:path"
import { ensurePrivateDir } from "../util/fs.js"
import { taskGraphReadiness, type TaskGraph } from "./task-graph.js"

export const WORKFLOW_PHASES = ["plan", "implement", "verify", "review", "done", "cancelled"] as const
export type WorkflowPhase = (typeof WORKFLOW_PHASES)[number]

export type WorkflowCheckpoint = {
  readonly id: string
  readonly phase: WorkflowPhase
  readonly agent: string
  readonly status: "pending" | "running" | "complete" | "failed" | "cancelled"
  readonly files: readonly string[]
  readonly attempts: number
  readonly progress: string
  readonly updatedAt: string
}

export type WorkflowEvidence = {
  readonly id: string
  readonly kind: "command" | "test" | "review"
  readonly summary: string
  readonly command?: string
  readonly exitCode?: number
  readonly outputDigest?: string
  readonly treeId?: string
  readonly durationMs?: number
  readonly at: string
}

export type WorkflowReview = {
  readonly approved: boolean
  readonly findings: readonly string[]
  readonly treeId?: string
  readonly at: string
}

export type WorkflowState = {
  readonly version: 1
  readonly id: string
  readonly task: string
  readonly phase: WorkflowPhase
  readonly cancelled: boolean
  readonly checkpoints: readonly WorkflowCheckpoint[]
  readonly evidence?: readonly WorkflowEvidence[]
  readonly review?: WorkflowReview
  readonly lastEvidenceTree?: string
  readonly graph?: TaskGraph
  readonly updatedAt: string
}

export function createWorkflow(task: string, id = "wf_" + crypto.randomUUID().replaceAll("-", "").slice(0, 20)): WorkflowState {
  if (!task.trim()) throw new Error("workflow task is required")
  return { version: 1, id, task: task.trim(), phase: "plan", cancelled: false, checkpoints: [], updatedAt: new Date().toISOString() }
}

export function addCheckpoint(state: WorkflowState, input: { phase: WorkflowPhase; agent: string; files?: readonly string[]; progress?: string }): WorkflowState {
  if (state.cancelled) throw new Error("workflow is cancelled")
  const running = state.checkpoints
    .filter((checkpoint) => checkpoint.status === "running")
    .flatMap((checkpoint) => checkpoint.files.map((file) => ({ agent: checkpoint.agent, file, mode: "write" as const })))
  const conflicts = ownershipConflicts([...running, ...(input.files ?? []).map((file) => ({ agent: input.agent, file, mode: "write" as const }))])
  if (conflicts.length > 0) throw new Error(`ownership conflict: ${conflicts.map((item) => item.file).join(", ")}`)
  const checkpoint: WorkflowCheckpoint = {
    id: "cp_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16),
    phase: input.phase,
    agent: input.agent,
    status: "running",
    files: [...(input.files ?? [])],
    attempts: 1,
    progress: input.progress ?? "",
    updatedAt: new Date().toISOString(),
  }
  return { ...state, phase: input.phase, checkpoints: [...state.checkpoints, checkpoint], updatedAt: checkpoint.updatedAt }
}

export function attachTaskGraph(state: WorkflowState, graph: TaskGraph): WorkflowState {
  if (state.cancelled) throw new Error("workflow is cancelled")
  return { ...state, graph, updatedAt: new Date().toISOString() }
}

export function finishCheckpoint(state: WorkflowState, checkpointId: string, status: "complete" | "failed" | "cancelled", progress?: string): WorkflowState {
  return {
    ...state,
    checkpoints: state.checkpoints.map((checkpoint) =>
      checkpoint.id === checkpointId ? { ...checkpoint, status, progress: progress ?? checkpoint.progress, updatedAt: new Date().toISOString() } : checkpoint,
    ),
    updatedAt: new Date().toISOString(),
  }
}

/** Mark checkpoints left running by a dead host as interrupted, preserving evidence. */
export function recoverInterruptedWorkflow(state: WorkflowState): WorkflowState {
  const running = state.checkpoints.filter((checkpoint) => checkpoint.status === "running")
  if (running.length === 0) return state
  const updatedAt = new Date().toISOString()
  return {
    ...state,
    checkpoints: state.checkpoints.map((checkpoint) =>
      checkpoint.status === "running"
        ? { ...checkpoint, status: "failed", progress: `${checkpoint.progress ? checkpoint.progress + "; " : ""}host interrupted before completion`, updatedAt }
        : checkpoint,
    ),
    updatedAt,
  }
}

export function advance(state: WorkflowState, phase: WorkflowPhase): WorkflowState {
  if (state.cancelled) throw new Error("workflow is cancelled")
  return { ...state, phase, updatedAt: new Date().toISOString() }
}

export function resumeWorkflow(state: WorkflowState, phase: WorkflowPhase = "plan"): WorkflowState {
  return { ...state, cancelled: false, phase, updatedAt: new Date().toISOString() }
}

export function cancelWorkflow(state: WorkflowState): WorkflowState {
  return { ...state, cancelled: true, phase: "cancelled", updatedAt: new Date().toISOString() }
}

export function recordEvidence(state: WorkflowState, input: Omit<WorkflowEvidence, "id" | "at">): WorkflowState {
  if (state.cancelled) throw new Error("workflow is cancelled")
  const evidence: WorkflowEvidence = {
    ...input,
    id: "ev_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16),
    at: new Date().toISOString(),
  }
  return {
    ...state,
    evidence: [...(state.evidence ?? []), evidence],
    lastEvidenceTree: evidence.treeId ?? state.lastEvidenceTree,
    updatedAt: evidence.at,
  }
}

export function recordReview(state: WorkflowState, input: { approved: boolean; findings?: readonly string[]; treeId?: string }): WorkflowState {
  if (state.cancelled) throw new Error("workflow is cancelled")
  const review: WorkflowReview = {
    approved: input.approved,
    findings: [...(input.findings ?? [])],
    treeId: input.treeId,
    at: new Date().toISOString(),
  }
  return { ...state, review, phase: input.approved ? "review" : state.phase, updatedAt: review.at }
}

export function completionReadiness(state: WorkflowState) {
  if (state.cancelled) return { ready: false, reasons: ["workflow is cancelled"] }
  const latest = new Map<string, WorkflowEvidence>()
  for (const item of state.evidence ?? []) latest.set(`${item.kind}:${item.command ?? item.summary}`, item)
  const evidence = [...latest.values()]
  const passed = evidence.filter((item) => (item.kind === "command" || item.kind === "test") && item.exitCode === 0)
  const failed = evidence.filter((item) => item.exitCode !== undefined && item.exitCode !== 0)
  const treeIds = [...new Set(evidence.map((item) => item.treeId).filter((value): value is string => Boolean(value)))]
  const reasons: string[] = []
  if (passed.length === 0) reasons.push("no successful command/test evidence")
  if (failed.length > 0) reasons.push(`${failed.length} failing command/test evidence item(s)`)
  if (treeIds.length === 0) reasons.push("evidence is not bound to a code tree")
  else if (treeIds.length > 1) reasons.push("evidence belongs to multiple code trees")
  else if (state.lastEvidenceTree && treeIds[0] !== state.lastEvidenceTree) reasons.push("latest evidence tree does not match workflow state")
  if (state.graph) {
    const graph = taskGraphReadiness(state.graph)
    if (!graph.ready) reasons.push(`task graph: ${graph.reasons.join("; ")}`)
  }
  if (!state.review) reasons.push("no independent review recorded")
  else if (!state.review.approved) reasons.push("review not approved")
  else if (treeIds.length === 1 && state.review.treeId !== treeIds[0]) reasons.push("review does not match evidence tree")
  return { ready: reasons.length === 0, reasons }
}

export function completeWorkflow(state: WorkflowState): WorkflowState {
  const readiness = completionReadiness(state)
  if (!readiness.ready) throw new Error(`workflow cannot complete: ${readiness.reasons.join("; ")}`)
  return advance(state, "done")
}

export function saveWorkflow(file: string, state: WorkflowState) {
  ensurePrivateDir(path.dirname(file))
  const temporary = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temporary, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 })
  fs.renameSync(temporary, file)
}

export function loadWorkflow(file: string): WorkflowState | null {
  if (!fs.existsSync(file)) return null
  const value = JSON.parse(fs.readFileSync(file, "utf8")) as WorkflowState
  if (value.version !== 1 || !Array.isArray(value.checkpoints)) throw new Error(`invalid workflow checkpoint: ${file}`)
  // Workflows written before explicit limitations existed remain readable.
  if (value.graph) {
    return {
      ...value,
      graph: {
        ...value.graph,
        tasks: value.graph.tasks.map((task) => ({ ...task, limitations: task.limitations ?? [] })),
      },
    }
  }
  return value
}

export type OwnershipClaim = { agent: string; file: string; mode: "read" | "write" }
export type OwnershipConflict = { file: string; agents: string[] }

export function ownershipConflicts(claims: readonly OwnershipClaim[]): OwnershipConflict[] {
  const writes = new Map<string, Set<string>>()
  for (const claim of claims) {
    if (claim.mode !== "write") continue
    const file = claim.file.replaceAll("\\", "/")
    const agents = writes.get(file) ?? new Set<string>()
    agents.add(claim.agent)
    writes.set(file, agents)
  }
  return [...writes.entries()].filter(([, agents]) => agents.size > 1).map(([file, agents]) => ({ file, agents: [...agents].sort() }))
}

export type LoopDecision = { action: "continue" | "retry" | "stop"; reason: string; delayMs: number }
export function loopDecision(input: { attempts: number; maxAttempts: number; progress: boolean; failures: number; maxFailures: number }): LoopDecision {
  if (input.attempts >= input.maxAttempts) return { action: "stop", reason: "attempt limit reached", delayMs: 0 }
  if (input.failures >= input.maxFailures) return { action: "stop", reason: "failure limit reached", delayMs: 0 }
  if (!input.progress) return { action: "retry", reason: "no measurable progress", delayMs: Math.min(30_000, 500 * 2 ** Math.max(0, input.failures)) }
  return { action: "continue", reason: "progress observed", delayMs: 0 }
}
