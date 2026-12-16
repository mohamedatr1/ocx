# OCX Engineering Task Graph — Phase 1

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Status: implemented library + workflow attachment + CLI plan input.

## Model

`overlay/packages/ocx/src/workflow/task-graph.ts`

Each task has:

- `id`, `title`, `objective`, `scope`, `files`
- dependency IDs
- acceptance criteria and test requirements
- risk level
- state: `planned`, `in_progress`, `blocked`, `failed`, `verified`, `complete`
- attempts, progress, last failure context
- evidence: command, exit code, optional tree ID, timestamp

## Invariants

- Duplicate IDs, unknown dependencies and cycles are rejected.
- A task cannot start until all dependencies are `verified` or `complete`.
- `verified` requires evidence; any failing evidence is rejected.
- Completed/verified tasks cannot be silently rewritten.
- Failure and blocked tasks retain context.
- Readiness requires every task to be verified/complete.
- Replanning supports adding tasks; completed work is not re-run.

## Integration

- `WorkflowState.graph?: TaskGraph`.
- `attachTaskGraph` stores the graph in workflow JSON.
- `completionReadiness` now refuses completion while an attached graph has
  failed, blocked, or incomplete tasks.
- `ocx workflow start "task" --plan graph.json` accepts an array or
  `{ "tasks": [...] }`. Invalid graphs are rejected.
- `ocx workflow status` renders task IDs, states, titles and last errors.
- `ocx workflow task <workflow> <task> start|verify|complete|fail|block`
  transitions tasks. `verify` executes each `--command` and records real exit
  status, tree identity and duration as evidence.

## Tests

- task graph: **7 pass** (dependency order, cycles, evidence, failure context,
  no silent rewrite, readiness, replanning).
- workflow state: graph completion gate covered.
- Existing workflow/runner tests pass.

## Limits

- No automatic plan generation from a user request; the graph is supplied.
- No GUI/graph editor.
- Task evidence does not yet bind to the same tree identity as workflow evidence.
- No task-level attempt limit or automatic retry policy; the runner remains
  checkpoint-oriented.
