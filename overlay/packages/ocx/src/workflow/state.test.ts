import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, test } from "bun:test"
import { advance, addCheckpoint, attachTaskGraph, cancelWorkflow, completeWorkflow, completionReadiness, createWorkflow, finishCheckpoint, loadWorkflow, loopDecision, ownershipConflicts, recordEvidence, recoverInterruptedWorkflow, recordReview, saveWorkflow } from "./state.js"
import { completeTask, createTaskGraph, startTask } from "./task-graph.js"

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

  test("enforces ownership conflicts inside addCheckpoint", () => {
    let state = createWorkflow("conflict")
    state = addCheckpoint(state, { phase: "implement", agent: "a", files: ["src/a.ts"] })
    expect(() => addCheckpoint(state, { phase: "implement", agent: "b", files: ["src/a.ts"] })).toThrow(/ownership conflict/)
  })

  test("detects write ownership conflicts", () => {
    expect(ownershipConflicts([{ agent: "a", file: "src/a.ts", mode: "write" }, { agent: "b", file: "src/a.ts", mode: "write" }])).toHaveLength(1)
    expect(ownershipConflicts([{ agent: "a", file: "src/a.ts", mode: "read" }, { agent: "b", file: "src/a.ts", mode: "write" }])).toHaveLength(0)
  })

  test("recovers a checkpoint left running by a dead host", () => {
    let state = createWorkflow("recovery")
    state = addCheckpoint(state, { phase: "implement", agent: "old", files: ["a.ts"] })
    const recovered = recoverInterruptedWorkflow(state)
    expect(recovered.checkpoints[0]?.status).toBe("failed")
    expect(recovered.checkpoints[0]?.progress).toContain("host interrupted")
  })

  test("requires successful evidence and an approved review before completion", () => {
    let state = createWorkflow("verify change")
    expect(completionReadiness(state).ready).toBe(false)
    state = recordEvidence(state, { kind: "test", summary: "bun test", command: "bun test", exitCode: 1, treeId: "tree-a" })
    expect(completionReadiness(state).ready).toBe(false)
    state = recordEvidence(state, { kind: "test", summary: "bun test", command: "bun test", exitCode: 0, treeId: "tree-a" })
    expect(completionReadiness(state).ready).toBe(false)
    state = recordReview(state, { approved: true, findings: ["reviewed diff"], treeId: "tree-a" })
    expect(completionReadiness(state).ready).toBe(true)
    expect(completeWorkflow(state).phase).toBe("done")
  })

  test("rejects evidence and review from different code trees", () => {
    let state = createWorkflow("verify tree")
    state = recordEvidence(state, { kind: "test", summary: "test", command: "test", exitCode: 0, treeId: "tree-a" })
    state = recordReview(state, { approved: true, treeId: "tree-b" })
    expect(completionReadiness(state).ready).toBe(false)
    expect(completionReadiness(state).reasons.join(" ")).toContain("review does not match")
    state = recordEvidence(state, { kind: "test", summary: "test again", command: "test again", exitCode: 0, treeId: "tree-b" })
    expect(completionReadiness(state).ready).toBe(false)
  })

  test("completion requires a ready task graph when one is attached", () => {
    let state = createWorkflow("graph completion")
    const graph = createTaskGraph([{ id: "impl", title: "Implement", objective: "write", scope: ["repo"], files: ["a.ts"], dependencies: [], acceptance: ["works"], tests: ["test"], risk: "low" }])
    state = attachTaskGraph(state, graph)
    state = recordEvidence(state, { kind: "test", summary: "test", command: "test", exitCode: 0, treeId: "tree-a" })
    state = recordReview(state, { approved: true, treeId: "tree-a" })
    expect(completionReadiness(state).ready).toBe(false)
    expect(completionReadiness(state).reasons.join(" ")).toContain("task graph")
    let next = startTask(state.graph!, "impl")
    next = completeTask(next, "impl", { status: "verified", evidence: [{ command: "test", exitCode: 0, treeId: "tree-a" }] })
    state = attachTaskGraph(state, next)
    expect(completionReadiness(state).ready).toBe(true)
  })

  test("loads legacy graphs without limitations and blocks completion when limitations exist", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-workflow-legacy-"))
    try {
      const file = path.join(dir, "state.json")
      let state = createWorkflow("legacy")
      const graph = createTaskGraph([{ id: "impl", title: "Implement", objective: "write", scope: ["repo"], files: ["a.ts"], dependencies: [], acceptance: ["works"], tests: ["test"], risk: "low" }])
      state = attachTaskGraph(state, graph)
      const raw = JSON.parse(JSON.stringify(state))
      delete raw.graph.tasks[0].limitations
      fs.writeFileSync(file, JSON.stringify(raw))
      const loaded = loadWorkflow(file)!
      expect(loaded.graph?.tasks[0]?.limitations).toEqual([])
      const inProgressGraph = { ...loaded.graph!, tasks: loaded.graph!.tasks.map((task) => ({ ...task, status: "in_progress" as const })) }
      const completed = { ...loaded, graph: completeTask(inProgressGraph, "impl", { status: "complete", limitations: ["manual check unavailable"] }) }
      const withEvidence = recordEvidence(completed, { kind: "test", summary: "test", command: "test", exitCode: 0, treeId: "tree-a" })
      const reviewed = recordReview(withEvidence, { approved: true, treeId: "tree-a" })
      expect(completionReadiness(reviewed).reasons.join(" ")).toContain("limitation")
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("stops or backs off on failed or progress-free loops", () => {
    expect(loopDecision({ attempts: 1, maxAttempts: 3, progress: true, failures: 0, maxFailures: 2 }).action).toBe("continue")
    expect(loopDecision({ attempts: 1, maxAttempts: 3, progress: false, failures: 1, maxFailures: 2 }).action).toBe("retry")
    expect(loopDecision({ attempts: 3, maxAttempts: 3, progress: true, failures: 0, maxFailures: 2 }).action).toBe("stop")
  })
})
