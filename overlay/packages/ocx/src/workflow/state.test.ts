import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, test } from "bun:test"
import { advance, addCheckpoint, cancelWorkflow, completeWorkflow, completionReadiness, createWorkflow, finishCheckpoint, loadWorkflow, loopDecision, ownershipConflicts, recordEvidence, recordReview, saveWorkflow } from "./state.js"

describe("durable workflow state", () => {
  test("round-trips phases and checkpoints atomically", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-workflow-"))
    try {
      const file = path.join(dir, "state.json")
      let state = createWorkflow("ship it")
      state = addCheckpoint(state, { phase: "implement", agent: "coder", files: ["src/a.ts"] })
      const checkpoint = state.checkpoints[0]!
      state = finishCheckpoint(state, checkpoint.id, "complete", "written")
      state = advance(state, "verify")
      saveWorkflow(file, state)
      expect(loadWorkflow(file)?.phase).toBe("verify")
      expect(loadWorkflow(file)?.checkpoints[0]?.status).toBe("complete")
      expect(cancelWorkflow(state).phase).toBe("cancelled")
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("detects write ownership conflicts", () => {
    expect(ownershipConflicts([{ agent: "a", file: "src/a.ts", mode: "write" }, { agent: "b", file: "src/a.ts", mode: "write" }])).toHaveLength(1)
    expect(ownershipConflicts([{ agent: "a", file: "src/a.ts", mode: "read" }, { agent: "b", file: "src/a.ts", mode: "write" }])).toHaveLength(0)
  })

  test("requires successful evidence and an approved review before completion", () => {
    let state = createWorkflow("verify change")
    expect(completionReadiness(state).ready).toBe(false)
    state = recordEvidence(state, { kind: "test", summary: "bun test", command: "bun test", exitCode: 1 })
    expect(completionReadiness(state).ready).toBe(false)
    state = recordEvidence(state, { kind: "test", summary: "bun test", command: "bun test", exitCode: 0 })
    expect(completionReadiness(state).ready).toBe(false)
    state = recordReview(state, { approved: true, findings: ["reviewed diff"] })
    expect(completionReadiness(state).ready).toBe(true)
    expect(completeWorkflow(state).phase).toBe("done")
  })

  test("stops or backs off on failed or progress-free loops", () => {
    expect(loopDecision({ attempts: 1, maxAttempts: 3, progress: true, failures: 0, maxFailures: 2 }).action).toBe("continue")
    expect(loopDecision({ attempts: 1, maxAttempts: 3, progress: false, failures: 1, maxFailures: 2 }).action).toBe("retry")
    expect(loopDecision({ attempts: 3, maxAttempts: 3, progress: true, failures: 0, maxFailures: 2 }).action).toBe("stop")
  })
})
