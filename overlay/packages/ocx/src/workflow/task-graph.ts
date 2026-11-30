export const TASK_STATES = ["planned", "in_progress", "blocked", "failed", "verified", "complete"] as const
export type TaskState = (typeof TASK_STATES)[number]

export type TaskEvidence = {
  readonly command: string
  readonly exitCode: number
  readonly treeId?: string
  readonly at: string
}

export type TaskNode = {
  readonly id: string
  readonly title: string
  readonly objective: string
  readonly scope: readonly string[]
  readonly files: readonly string[]
  readonly dependencies: readonly string[]
  readonly acceptance: readonly string[]
  readonly tests: readonly string[]
  readonly risk: "low" | "medium" | "high"
  readonly status: TaskState
  readonly attempts: number
  readonly progress: string
  readonly lastError?: string
  readonly evidence: readonly TaskEvidence[]
  readonly updatedAt: string
}

export type TaskGraph = { readonly version: 1; readonly tasks: readonly TaskNode[] }
export type TaskInput = Omit<TaskNode, "status" | "attempts" | "progress" | "evidence" | "updatedAt" | "lastError">

function now() { return new Date().toISOString() }

function cloneNode(node: TaskNode, patch: Partial<TaskNode>): TaskNode {
  return { ...node, ...patch, updatedAt: patch.updatedAt ?? now() }
}

function hasCycle(tasks: readonly TaskNode[], extra?: TaskNode): boolean {
  const map = new Map(tasks.map((task) => [task.id, task]))
  if (extra) map.set(extra.id, extra)
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (visited.has(id)) return false
    const task = map.get(id)
    if (!task) return false
    visiting.add(id)
    for (const dependency of task.dependencies) if (visit(dependency)) return true
    visiting.delete(id)
    visited.add(id)
    return false
  }
  return [...map.keys()].some((id) => visit(id))
}

export function createTaskGraph(tasks: readonly TaskInput[] = []): TaskGraph {
  const graph: TaskGraph = {
    version: 1,
    tasks: tasks.map((task) => ({ ...task, status: "planned", attempts: 0, progress: "", evidence: [], updatedAt: now() })),
  }
  validate(graph)
  return graph
}

function validate(graph: TaskGraph) {
  const ids = new Set<string>()
  for (const task of graph.tasks) {
    if (!/^[A-Za-z0-9._:-]{1,100}$/.test(task.id)) throw new Error(`invalid task id: ${task.id}`)
    if (ids.has(task.id)) throw new Error(`duplicate task id: ${task.id}`)
    ids.add(task.id)
  }
  for (const task of graph.tasks) {
    for (const dependency of task.dependencies) if (!ids.has(dependency)) throw new Error(`task ${task.id} depends on unknown ${dependency}`)
  }
  if (hasCycle(graph.tasks)) throw new Error("task graph contains a cycle")
}

export function addTask(graph: TaskGraph, input: TaskInput): TaskGraph {
  if (graph.tasks.some((task) => task.id === input.id)) throw new Error(`duplicate task id: ${input.id}`)
  const task: TaskNode = { ...input, status: "planned", attempts: 0, progress: "", evidence: [], updatedAt: now() }
  const next = { ...graph, tasks: [...graph.tasks, task] }
  validate(next)
  return next
}

export function updateTask(graph: TaskGraph, id: string, patch: Partial<Pick<TaskNode, "title" | "objective" | "scope" | "files" | "dependencies" | "acceptance" | "tests" | "risk">>): TaskGraph {
  const current = graph.tasks.find((task) => task.id === id)
  if (!current) throw new Error(`unknown task: ${id}`)
  if (current.status === "complete" || current.status === "verified") throw new Error(`refusing to silently rewrite ${current.status} task: ${id}`)
  const next = { ...graph, tasks: graph.tasks.map((task) => task.id === id ? cloneNode(task, patch) : task) }
  validate(next)
  return next
}

export function readyTasks(graph: TaskGraph): readonly TaskNode[] {
  return graph.tasks.filter((task) => {
    if (task.status !== "planned" && task.status !== "blocked") return false
    return task.dependencies.every((id) => {
      const dependency = graph.tasks.find((item) => item.id === id)
      return dependency?.status === "verified" || dependency?.status === "complete"
    })
  })
}

export function startTask(graph: TaskGraph, id: string): TaskGraph {
  const task = graph.tasks.find((item) => item.id === id)
  if (!task) throw new Error(`unknown task: ${id}`)
  if (task.status !== "planned" && task.status !== "blocked" && task.status !== "failed") throw new Error(`task ${id} cannot start from ${task.status}`)
  if (!task.dependencies.every((dependency) => {
    const item = graph.tasks.find((candidate) => candidate.id === dependency)
    return item?.status === "verified" || item?.status === "complete"
  })) throw new Error(`task ${id} has unfinished dependencies`)
  return { ...graph, tasks: graph.tasks.map((item) => item.id === id ? cloneNode(item, { status: "in_progress", attempts: item.attempts + 1, progress: "" }) : item) }
}

export function completeTask(
  graph: TaskGraph,
  id: string,
  input: { status: "verified" | "complete"; progress?: string; evidence?: readonly Omit<TaskEvidence, "at">[] },
): TaskGraph {
  const task = graph.tasks.find((item) => item.id === id)
  if (!task) throw new Error(`unknown task: ${id}`)
  if (task.status !== "in_progress") throw new Error(`task ${id} cannot complete from ${task.status}`)
  const evidence = (input.evidence ?? []).map((item) => ({ ...item, at: now() }))
  if (input.status === "verified" && evidence.length === 0) throw new Error(`task ${id} requires evidence before verification`)
  if (evidence.some((item) => item.exitCode !== 0)) throw new Error(`task ${id} has failing evidence`)
  return {
    ...graph,
    tasks: graph.tasks.map((item) => item.id === id
      ? cloneNode(item, { status: input.status, progress: input.progress ?? item.progress, evidence: [...item.evidence, ...evidence] })
      : item),
  }
}

export function blockTask(graph: TaskGraph, id: string, reason: string): TaskGraph {
  return setState(graph, id, "blocked", reason)
}

export function failTask(graph: TaskGraph, id: string, error: string): TaskGraph {
  return setState(graph, id, "failed", error)
}

function setState(graph: TaskGraph, id: string, status: TaskState, reason: string) {
  const task = graph.tasks.find((item) => item.id === id)
  if (!task) throw new Error(`unknown task: ${id}`)
  if (task.status === "complete" || task.status === "verified") throw new Error(`refusing to regress completed task: ${id}`)
  return {
    ...graph,
    tasks: graph.tasks.map((item) => item.id === id
      ? cloneNode(item, status === "failed" ? { status, lastError: reason } : { status, progress: reason })
      : item),
  }
}

export function taskGraphReadiness(graph: TaskGraph) {
  const failed = graph.tasks.filter((task) => task.status === "failed")
  const blocked = graph.tasks.filter((task) => task.status === "blocked")
  const incomplete = graph.tasks.filter((task) => task.status !== "verified" && task.status !== "complete")
  const reasons: string[] = []
  if (failed.length > 0) reasons.push(`${failed.length} failed task(s)`)
  if (blocked.length > 0) reasons.push(`${blocked.length} blocked task(s)`)
  if (incomplete.length > 0) reasons.push(`${incomplete.length} incomplete task(s)`)
  return { ready: reasons.length === 0, reasons, failed, blocked, incomplete }
}

export function taskGraphSummary(graph: TaskGraph) {
  return Object.fromEntries(TASK_STATES.map((state) => [state, graph.tasks.filter((task) => task.status === state).length]))
}
