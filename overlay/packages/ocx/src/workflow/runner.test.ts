import { expect, test } from "bun:test"
import { createWorkflow } from "./state.js"
import { runWorkflow } from "./runner.js"
import type { AgentAdapter } from "../ports/agent.js"

function adapter(events: Parameters<() => AsyncIterable<any>> extends never ? never : any[]): AgentAdapter {
  return {
    version: 1,
    id: "fake",
    integration: "experimental",
    capabilities: () => ({ context: false, memory: false, tools: false, approvals: false, streaming: true, verification: false }),
    start: async () => ({
      id: "s",
      events: async function* () { for (const event of events) yield event },
      interrupt: async () => true,
      close: async () => {},
    }),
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
