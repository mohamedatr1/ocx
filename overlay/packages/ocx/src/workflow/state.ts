import fs from "node:fs"
import path from "node:path"
import { ensurePrivateDir } from "../util/fs.js"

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

export type WorkflowState = {
  readonly version: 1
  readonly id: string
  readonly task: string
  readonly phase: WorkflowPhase
  readonly cancelled: boolean
  readonly checkpoints: readonly WorkflowCheckpoint[]
  readonly updatedAt: string
}

export function createWorkflow(task: string, id = "wf_" + crypto.randomUUID().replaceAll("-", "").slice(0, 20)): WorkflowState {
  if (!task.trim()) throw new Error("workflow task is required")
  return { version: 1, id, task: task.trim(), phase: "plan", cancelled: false, checkpoints: [], updatedAt: new Date().toISOString() }
}

export function addCheckpoint(state: WorkflowState, input: { phase: WorkflowPhase; agent: string; files?: readonly string[]; progress?: string }): WorkflowState {
  if (state.cancelled) throw new Error("workflow is cancelled")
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

export function finishCheckpoint(state: WorkflowState, checkpointId: string, status: "complete" | "failed" | "cancelled", progress?: string): WorkflowState {
  return {
    ...state,
    checkpoints: state.checkpoints.map((checkpoint) =>
      checkpoint.id === checkpointId ? { ...checkpoint, status, progress: progress ?? checkpoint.progress, updatedAt: new Date().toISOString() } : checkpoint,
    ),
    updatedAt: new Date().toISOString(),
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
