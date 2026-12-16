import { expect, test } from "bun:test"
import { createWorkflow, addCheckpoint } from "./state.js"
import { runWorkflow } from "./runner.js"
import type { AgentAdapter, AgentEvent, AgentStartInput } from "../ports/agent.js"

function adapter(events: AgentEvent[], options: { tools?: boolean; onStart?: (input: AgentStartInput) => void; interrupt?: () => void; delay?: number } = {}): AgentAdapter {
  return {
    version: 1,
    id: "fake",
    integration: "experimental",
    capabilities: () => ({ context: false, memory: false, tools: options.tools ?? false, approvals: false, streaming: true, verification: false }),
    start: async (input) => {
      options.onStart?.(input)
      return {
        id: "s",
        events: async function* () {
          if (options.delay) await Bun.sleep(options.delay)
          for (const event of events) yield event
        },
        interrupt: async () => { options.interrupt?.(); return true },
        close: async () => {},
      }
    },
  }
}

test("runs a successful workflow and records a completed checkpoint", async () => {
  const state = createWorkflow("fix runner")
  const result = await runWorkflow(adapter([{ type: "text", text: "working" }, { type: "done", outcome: "succeeded" }]), state, { task: "fix", directory: process.cwd() })
  expect(result.outcome).toBe("succeeded")
  expect(result.state.checkpoints[0]?.status).toBe("complete")
})

test("cancels at the host boundary before starting an agent", async () => {
  const state = createWorkflow("cancel runner")
  const controller = new AbortController()
  controller.abort()
  const result = await runWorkflow(adapter([{ type: "done", outcome: "succeeded" }]), state, { task: "cancel", directory: process.cwd() }, { signal: controller.signal })
  expect(result.outcome).toBe("cancelled")
  expect(result.state.checkpoints[0]?.status).toBe("cancelled")
})

test("stops after bounded failures and reports failure", async () => {
  const state = createWorkflow("fail runner")
  const result = await runWorkflow(adapter([{ type: "error", message: "nope" }]), state, { task: "fail", directory: process.cwd() }, { maxAttempts: 1, maxFailures: 1, sleep: async () => {} })
  expect(result.outcome).toBe("failed")
  expect(result.state.checkpoints[0]?.status).toBe("failed")
})


test("requires explicit destructive approval for tool-capable adapters", async () => {
  const state = createWorkflow("approval")
  await expect(runWorkflow(adapter([{ type: "done", outcome: "succeeded" }], { tools: true }), state, { task: "x", directory: process.cwd() })).rejects.toThrow(/destructive/)
  const approved = await runWorkflow(adapter([{ type: "done", outcome: "succeeded" }], { tools: true }), state, { task: "x", directory: process.cwd() }, { approveDestructive: true })
  expect(approved.outcome).toBe("succeeded")
})

test("cancels an in-flight session and interrupts it", async () => {
  let interrupted = false
  const controller = new AbortController()
  const state = createWorkflow("cancel inflight")
  const result = runWorkflow(adapter([{ type: "done", outcome: "succeeded" }], { delay: 20, interrupt: () => { interrupted = true } }), state, { task: "x", directory: process.cwd() }, { signal: controller.signal })
  setTimeout(() => controller.abort(), 1)
  const finished = await result
  expect(finished.outcome).toBe("cancelled")
  expect(interrupted).toBe(true)
  expect(finished.state.checkpoints[0]?.status).toBe("cancelled")
})

test("refuses automatic retry for non-idempotent transient failures", async () => {
  let starts = 0
  const nonIdempotent: AgentAdapter = {
    version: 1,
    id: "non-idempotent",
    integration: "experimental",
    capabilities: () => ({ context: false, memory: false, tools: false, approvals: false, streaming: true, verification: false }),
    start: async () => {
      starts++
      return {
        id: "s",
        events: async function* () { yield { type: "error", message: "timed out", retryable: true } },
        interrupt: async () => true,
        close: async () => {},
      }
    },
  }
  const result = await runWorkflow(nonIdempotent, createWorkflow("non-idempotent"), { task: "x", directory: process.cwd() }, { idempotent: false, maxAttempts: 3, sleep: async () => {} })
  expect(result.outcome).toBe("failed")
  expect(result.attempts).toBe(1)
  expect(starts).toBe(1)
  expect(result.state.checkpoints[0]?.progress).toContain("non-idempotent")
})

test("ignores events yielded after host cancellation", async () => {
  let release: (() => void) | undefined
  let interrupted = false
  const controller = new AbortController()
  const adapterWithLateEvents: AgentAdapter = {
    version: 1,
    id: "late",
    integration: "experimental",
    capabilities: () => ({ context: false, memory: false, tools: false, approvals: false, streaming: true, verification: false }),
    start: async () => ({
      id: "s",
      events: async function* () {
        yield { type: "text", text: "before" }
        await new Promise<void>((resolve) => { release = resolve })
        yield { type: "text", text: "after" }
        yield { type: "done", outcome: "succeeded" }
      },
      interrupt: async () => { interrupted = true; release?.(); return true },
      close: async () => {},
    }),
  }
  const run = runWorkflow(adapterWithLateEvents, createWorkflow("late"), { task: "x", directory: process.cwd() }, { signal: controller.signal })
  setTimeout(() => controller.abort(), 1)
  await Bun.sleep(10)
  const result = await run
  expect(interrupted).toBe(true)
  expect(result.outcome).toBe("cancelled")
  expect(result.events.some((event) => event.type === "text" && event.text === "after")).toBe(false)
})

test("does not retry permanent errors", async () => {
  let starts = 0
  const permanent: AgentAdapter = {
    version: 1,
    id: "permanent",
    integration: "experimental",
    capabilities: () => ({ context: false, memory: false, tools: false, approvals: false, streaming: true, verification: false }),
    start: async () => {
      starts++
      return {
        id: "s",
        events: async function* () { yield { type: "error", message: "invalid input" } },
        interrupt: async () => true,
        close: async () => {},
      }
    },
  }
  const result = await runWorkflow(permanent, createWorkflow("permanent"), { task: "x", directory: process.cwd() }, { maxAttempts: 3, maxFailures: 3, sleep: async () => {} })
  expect(result.outcome).toBe("failed")
  expect(result.attempts).toBe(1)
  expect(starts).toBe(1)
})

test("times out an attempt and retries within the bound", async () => {
  let interrupted = false
  const state = createWorkflow("timeout")
  const result = await runWorkflow(adapter([{ type: "done", outcome: "succeeded" }], { delay: 50, interrupt: () => { interrupted = true } }), state, { task: "x", directory: process.cwd() }, { attemptTimeoutMs: 5, maxAttempts: 1, maxFailures: 1, sleep: async () => {} })
  expect(result.outcome).toBe("failed")
  expect(result.attempts).toBe(1)
  expect(interrupted).toBe(true)
})

test("suppresses duplicate tool events by call id", async () => {
  const state = createWorkflow("duplicates")
  const result = await runWorkflow(adapter([
    { type: "tool", name: "edit", status: "done", callId: "call-1" },
    { type: "tool", name: "edit", status: "done", callId: "call-1" },
    { type: "done", outcome: "succeeded" },
  ]), state, { task: "x", directory: process.cwd() })
  expect(result.events.filter((event) => event.type === "tool")).toHaveLength(1)
})

test("passes a stable idempotency key across retries", async () => {
  const keys: string[] = []
  let calls = 0
  const retryAdapter: AgentAdapter = {
    version: 1,
    id: "retry",
    integration: "experimental",
    capabilities: () => ({ context: false, memory: false, tools: false, approvals: false, streaming: true, verification: false }),
    start: async (input) => {
      keys.push(input.idempotencyKey ?? "")
      calls++
      return {
        id: "s",
        events: async function* () {
          if (calls === 1) yield { type: "error", message: "timed out", retryable: true }
          else yield { type: "done", outcome: "succeeded" }
        },
        interrupt: async () => true,
        close: async () => {},
      }
    },
  }
  const result = await runWorkflow(retryAdapter, createWorkflow("retry"), { task: "x", directory: process.cwd() }, { maxAttempts: 2, maxFailures: 2, sleep: async () => {} })
  expect(result.outcome).toBe("succeeded")
  expect(result.attempts).toBe(2)
  expect(keys).toHaveLength(2)
  expect(keys[0]).toBe(keys[1])
  expect(keys[0]!.length).toBeGreaterThan(0)
})

test("recovers a checkpoint left running by a dead host before starting", async () => {
  let state = createWorkflow("recovery")
  state = addCheckpoint(state, { phase: "implement", agent: "old", files: ["a.ts"] })
  const result = await runWorkflow(adapter([{ type: "done", outcome: "succeeded" }]), state, { task: "x", directory: process.cwd() })
  expect(result.state.checkpoints[0]?.status).toBe("failed")
  expect(result.state.checkpoints[0]?.progress).toContain("host interrupted")
  expect(result.state.checkpoints[1]?.status).toBe("complete")
})
