import type { AgentAdapter, AgentEvent, AgentStartInput } from "../ports/agent.js"
import {
  addCheckpoint,
  finishCheckpoint,
  loopDecision,
  ownershipConflicts,
  recoverInterruptedWorkflow,
  type WorkflowState,
} from "./state.js"
import { backoffDelay, classifyFailure, sleepWithSignal } from "./retry.js"

export type WorkflowRunnerOptions = {
  readonly maxAttempts?: number
  readonly maxFailures?: number
  readonly signal?: AbortSignal
  readonly sleep?: (ms: number) => Promise<void>
  readonly files?: readonly string[]
  /** Hard cap for one adapter attempt; the session is interrupted and the tree is closed. */
  readonly attemptTimeoutMs?: number
  /** Tool-capable adapters require an explicit host approval, not just a start approval. */
  readonly approveDestructive?: boolean
  /** When false, an ambiguous transient failure is never retried automatically. */
  readonly idempotent?: boolean
  readonly random?: () => number
}

export type WorkflowRunResult = {
  readonly state: WorkflowState
  readonly outcome: "succeeded" | "failed" | "cancelled"
  readonly attempts: number
  readonly events: readonly AgentEvent[]
}

/**
 * Small orchestration core around a versioned agent adapter. The host remains
 * responsible for commits and destructive effects; this runner only starts,
 * times out and prunes executions, applies bounded retry policy and records a
 * workflow checkpoint. A tool-capable adapter requires `approveDestructive`.
 */
export async function runWorkflow(
  adapter: AgentAdapter,
  state: WorkflowState,
  input: AgentStartInput,
  options: WorkflowRunnerOptions = {},
): Promise<WorkflowRunResult> {
  if (state.cancelled) return { state, outcome: "cancelled", attempts: 0, events: [] }
  if (adapter.capabilities().tools && !options.approveDestructive) {
    throw new Error("destructive-action approval required for a tool-capable agent")
  }
  state = recoverInterruptedWorkflow(state)
  const files = [...(options.files ?? [])]
  const claims = state.checkpoints
    .filter((checkpoint) => checkpoint.status === "running")
    .flatMap((checkpoint) => checkpoint.files.map((file) => ({ agent: checkpoint.agent, file, mode: "write" as const })))
  const conflicts = ownershipConflicts([...claims, ...files.map((file) => ({ agent: adapter.id, file, mode: "write" as const }))])
  if (conflicts.length > 0) throw new Error(`ownership conflict: ${conflicts.map((item) => item.file).join(", ")}`)

  let next = addCheckpoint(state, { phase: "implement", agent: adapter.id, files })
  const checkpointID = next.checkpoints.at(-1)!.id
  const events: AgentEvent[] = []
  const seenToolCalls = new Set<string>()
  let attempts = 0
  let failures = 0
  const random = options.random ?? Math.random

  while (true) {
    if (options.signal?.aborted) {
      next = finishCheckpoint(next, checkpointID, "cancelled", "cancelled by host")
      return { state: next, outcome: "cancelled", attempts, events }
    }
    attempts++
    let progress = false
    let outcome: "succeeded" | "failed" | "interrupted" = "failed"
    let retryable = true
    let reason = "agent failed"
    let session: Awaited<ReturnType<AgentAdapter["start"]>> | undefined
    try {
      session = await adapter.start({ ...input, directory: input.directory, idempotencyKey: checkpointID })
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error)
      retryable = classifyFailure(error) === "transient"
    }
    if (session) {
      let timedOut = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const onAbort = () => { void session!.interrupt().catch(() => undefined) }
      options.signal?.addEventListener("abort", onAbort, { once: true })
      const consume = (async () => {
        for await (const event of session!.events()) {
          if (options.signal?.aborted) return
          if (event.type === "tool" && event.callId) {
            const key = `${event.callId}:${event.name}:${event.status}`
            if (seenToolCalls.has(key)) continue
            seenToolCalls.add(key)
          }
          events.push(event)
          if (event.type === "text" || event.type === "tool") progress = true
          if (event.type === "done") outcome = event.outcome
          if (event.type === "error") {
            outcome = "failed"
            reason = event.message
            retryable = event.retryable ?? classifyFailure(new Error(event.message)) === "transient"
          }
        }
      })().catch((error) => {
        outcome = "failed"
        reason = error instanceof Error ? error.message : String(error)
        retryable = classifyFailure(error) === "transient"
      })
      try {
        const timeoutMs = options.attemptTimeoutMs ?? 120_000
        await Promise.race([
          consume,
          new Promise<void>((resolve) => {
            timer = setTimeout(() => {
              timedOut = true
              void session!.interrupt().catch(() => undefined)
              resolve()
            }, timeoutMs)
          }),
        ])
        if (timedOut) {
          outcome = "failed"
          reason = `attempt timed out after ${timeoutMs}ms`
          retryable = true
        }
        if (options.signal?.aborted) {
          await session.interrupt()
          outcome = "interrupted"
          reason = "cancelled by host"
          retryable = false
        }
      } finally {
        if (timer) clearTimeout(timer)
        options.signal?.removeEventListener("abort", onAbort)
        await session.close().catch(() => undefined)
      }
    }
    if ((outcome as string) === "succeeded") {
      next = finishCheckpoint(next, checkpointID, "complete", "agent completed")
      return { state: next, outcome: "succeeded", attempts, events }
    }
    failures++
    if (options.idempotent === false) {
      next = finishCheckpoint(next, checkpointID, outcome === "interrupted" ? "cancelled" : "failed", `${reason}; automatic retry refused for non-idempotent operation`)
      return { state: next, outcome: outcome === "interrupted" ? "cancelled" : "failed", attempts, events }
    }
    if (!retryable) {
      next = finishCheckpoint(next, checkpointID, outcome === "interrupted" ? "cancelled" : "failed", reason)
      return { state: next, outcome: outcome === "interrupted" ? "cancelled" : "failed", attempts, events }
    }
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
    if (options.signal?.aborted) {
      next = finishCheckpoint(next, checkpointID, "cancelled", "cancelled by host")
      return { state: next, outcome: "cancelled", attempts, events }
    }
    const delayMs = decision.delayMs > 0
      ? backoffDelay(1, { maxAttempts: 1, baseDelayMs: decision.delayMs, maxDelayMs: decision.delayMs, jitterRatio: 0.2 }, random)
      : 0
    try {
      if (options.sleep) await options.sleep(delayMs)
      else await sleepWithSignal(delayMs, options.signal)
    } catch {
      next = finishCheckpoint(next, checkpointID, "cancelled", "cancelled by host")
      return { state: next, outcome: "cancelled", attempts, events }
    }
  }
}
