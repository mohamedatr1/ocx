import { describe, expect, test } from "bun:test"
import { addTask, blockTask, cancelTask, completeTask, createTaskGraph, failTask, readyTasks, startTask, taskGraphReadiness, updateTask } from "./task-graph.js"

const task = (id: string, dependencies: string[] = []) => ({
  id,
  title: id,
  objective: `do ${id}`,
  scope: ["repo"],
  files: ["src/a.ts"],
  dependencies,
  acceptance: [`${id} works`],
  tests: ["bun test"],
  risk: "low" as const,
})

describe("engineering task graph", () => {
  test("enforces dependency order", () => {
    let graph = createTaskGraph([task("a"), task("b", ["a"])])
    expect(readyTasks(graph).map((item) => item.id)).toEqual(["a"])
    graph = startTask(graph, "a")
    expect(() => startTask(graph, "b")).toThrow(/dependencies/)
    graph = completeTask(graph, "a", { status: "verified", evidence: [{ command: "bun test", exitCode: 0, treeId: "tree" }] })
    expect(readyTasks(graph).map((item) => item.id)).toEqual(["b"])
  })

  test("rejects cycles and unknown dependencies", () => {
    expect(() => createTaskGraph([task("a", ["b"]), task("b", ["a"])])).toThrow(/cycle/)
    expect(() => createTaskGraph([task("a", ["missing"])])).toThrow(/unknown/)
  })

  test("requires evidence for verification and retains failure context", () => {
    let graph = createTaskGraph([task("a")])
    graph = startTask(graph, "a")
    expect(() => completeTask(graph, "a", { status: "verified" })).toThrow(/evidence/)
    graph = failTask(graph, "a", "compile error")
    expect(graph.tasks[0]?.status).toBe("failed")
    expect(graph.tasks[0]?.lastError).toBe("compile error")
    expect(taskGraphReadiness(graph).reasons.join(" ")).toContain("failed")
    graph = blockTask(graph, "a", "waiting")
    expect(graph.tasks[0]?.status).toBe("blocked")
  })

  test("failed tasks can be retried and retain their last error", () => {
    let graph = createTaskGraph([task("a")])
    graph = startTask(graph, "a")
    graph = failTask(graph, "a", "boom")
    expect(graph.tasks[0]?.status).toBe("failed")
    expect(graph.tasks[0]?.lastError).toBe("boom")
    graph = startTask(graph, "a")
    expect(graph.tasks[0]?.status).toBe("in_progress")
    expect(graph.tasks[0]?.attempts).toBe(2)
  })

  test("does not silently rewrite completed work", () => {
    let graph = createTaskGraph([task("a")])
    graph = startTask(graph, "a")
    graph = completeTask(graph, "a", { status: "verified", evidence: [{ command: "test", exitCode: 0 }] })
    expect(() => updateTask(graph, "a", { objective: "new" })).toThrow(/silently rewrite/)
    expect(() => startTask(graph, "a")).toThrow(/cannot start/)
  })

  test("reports overall readiness only for complete task graph", () => {
    let graph = createTaskGraph([task("a"), task("b", ["a"])])
    expect(taskGraphReadiness(graph).ready).toBe(false)
    graph = startTask(graph, "a")
    graph = completeTask(graph, "a", { status: "verified", evidence: [{ command: "test", exitCode: 0 }] })
    graph = startTask(graph, "b")
    graph = completeTask(graph, "b", { status: "verified", evidence: [{ command: "test", exitCode: 0 }] })
    expect(taskGraphReadiness(graph).ready).toBe(true)
  })

  test("requires explicit limitations for unverified completion and blocks readiness", () => {
    let graph = createTaskGraph([task("a")])
    graph = startTask(graph, "a")
    expect(() => completeTask(graph, "a", { status: "complete" })).toThrow(/limitation/)
    graph = completeTask(graph, "a", { status: "complete", limitations: ["manual UI check unavailable"] })
    expect(graph.tasks[0]?.limitations).toEqual(["manual UI check unavailable"])
    expect(taskGraphReadiness(graph).ready).toBe(false)
    expect(taskGraphReadiness(graph).limitations).toEqual(["a: manual UI check unavailable"])
  })

  test("cancellation is terminal and cascades to dependents", () => {
    let graph = createTaskGraph([task("a"), task("b", ["a"]), task("c", ["b"]), task("d")])
    graph = startTask(graph, "a")
    graph = startTask(graph, "d")
    graph = cancelTask(graph, "a", "superseded")
    expect(graph.tasks.find((item) => item.id === "a")?.status).toBe("cancelled")
    expect(graph.tasks.find((item) => item.id === "b")?.status).toBe("cancelled")
    expect(graph.tasks.find((item) => item.id === "c")?.status).toBe("cancelled")
    expect(graph.tasks.find((item) => item.id === "d")?.status).toBe("in_progress")
    expect(taskGraphReadiness(graph).ready).toBe(false)
    expect(() => startTask(graph, "a")).toThrow()
  })

  test("supports incremental replanning", () => {
    let graph = createTaskGraph([task("a")])
    graph = startTask(graph, "a")
    graph = completeTask(graph, "a", { status: "verified", evidence: [{ command: "test", exitCode: 0 }] })
    graph = addTask(graph, task("b", ["a"]))
    expect(graph.tasks).toHaveLength(2)
    expect(readyTasks(graph).map((item) => item.id)).toEqual(["b"])
  })
})
