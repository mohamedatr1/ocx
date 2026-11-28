import type { AgentAdapter, AgentEvent, AgentStartInput } from "../ports/agent.js"
import {
  addCheckpoint,
  finishCheckpoint,
  loopDecision,
  ownershipConflicts,
  type WorkflowState,
} from "./state.js"

export type WorkflowRunnerOptions = {
  readonly maxAttempts?: number
  readonly maxFailures?: number
  readonly signal?: AbortSignal
  readonly sleep?: (ms: number) => Promise<void>
  readonly files?: readonly string[]
}

export type WorkflowRunResult = {
  readonly state: WorkflowState
  readonly outcome: "succeeded" | "failed" | "cancelled"
  readonly attempts: number
  readonly events: readonly AgentEvent[]
}

/**
 * Small orchestration core around a versioned agent adapter. The host remains
 * responsible for approvals, commits and destructive actions; this runner only
 * starts/prunes an execution, applies bounded retry/no-progress policy and
 * records a workflow checkpoint.
 */
export async function runWorkflow(
  adapter: AgentAdapter,
  state: WorkflowState,
  input: AgentStartInput,
  options: WorkflowRunnerOptions = {},
): Promise<WorkflowRunResult> {
  if (state.cancelled) return { state, outcome: "cancelled", attempts: 0, events: [] }
  const files = [...(options.files ?? [])]
  const claims = state.checkpoints
    .filter((checkpoint) => checkpoint.status === "running")
    .flatMap((checkpoint) => checkpoint.files.map((file) => ({ agent: checkpoint.agent, file, mode: "write" as const })))
  const conflicts = ownershipConflicts([...claims, ...files.map((file) => ({ agent: adapter.id, file, mode: "write" as const }))])
  if (conflicts.length > 0) throw new Error(`ownership conflict: ${conflicts.map((item) => item.file).join(", ")}`)

  let next = addCheckpoint(state, { phase: "implement", agent: adapter.id, files })
  const checkpointID = next.checkpoints.at(-1)!.id
  const events: AgentEvent[] = []
  let attempts = 0
  let failures = 0
  const sleep = options.sleep ?? ((ms: number) => Bun.sleep(ms))

  while (true) {
    if (options.signal?.aborted) {
      next = finishCheckpoint(next, checkpointID, "cancelled", "cancelled by host")
      return { state: next, outcome: "cancelled", attempts, events }
    }
    attempts++
    let progress = false
    let outcome: "succeeded" | "failed" | "interrupted" = "failed"
    const session = await adapter.start({ ...input, directory: input.directory })
    try {
      for await (const event of session.events()) {
        events.push(event)
        if (event.type === "text" || event.type === "tool") progress = true
        if (event.type === "done") outcome = event.outcome
        if (event.type === "error") outcome = "failed"
      }
      if (options.signal?.aborted) {
        await session.interrupt()
        outcome = "interrupted"
      }
    } catch {
      outcome = "failed"
    } finally {
      await session.close().catch(() => undefined)
    }
    if (outcome === "succeeded") {
      next = finishCheckpoint(next, checkpointID, "complete", "agent completed")
      return { state: next, outcome: "succeeded", attempts, events }
    }
    failures++
    const decision = loopDecision({
      attempts,
      maxAttempts: options.maxAttempts ?? 3,
      progress,
      failures,
      maxFailures: options.maxFailures ?? 2,
    })
    if (decision.action === "stop") {
      next = finishCheckpoint(next, checkpointID, outcome === "interrupted" ? "cancelled" : "failed", decision.reason)
      return { state: next, outcome: outcome === "interrupted" ? "cancelled" : "failed", attempts, events }
    }
    await sleep(decision.delayMs)
  }
}
