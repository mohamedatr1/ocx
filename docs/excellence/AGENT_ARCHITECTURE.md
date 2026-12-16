# Agent and Orchestration Architecture

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Status: **PARTIALLY VERIFIED**  
Source: `8574b95` + dirty excellence changes; upstream `4e517ca` (v2.4.3).

## Execution model

OCX orchestrates an adapter-based agent loop:

```text
request -> workflow state -> task graph -> adapter start
        -> SSE events -> tool events -> retry/timeout/cancel
        -> checkpoint/evidence -> review -> completion gate
```

| Component | File | Responsibility |
| --- | --- | --- |
| Workflow state | `overlay/packages/ocx/src/workflow/state.ts` | Phases, checkpoints, ownership, evidence, review, persisted completion gate |
| Task graph | `workflow/task-graph.ts` | Dependencies, cycle/unknown-reference validation, states, evidence, limitations, cancellation |
| Runner | `workflow/runner.ts` | Adapter lifecycle, attempt timeout, cancellation, retry loop, progress, duplicate tool-event suppression |
| Retry policy | `workflow/retry.ts` | Transient/permanent/cancelled classification, bounded exponential backoff with jitter |
| Effects journal | `workflow/effects.ts` | Idempotency claims for verification commands |
| Adapters | `ports/agent.ts`, `http-agent.ts`, `process-agent.ts` | Protocol boundary; process/HTTP implementations |

## Improvements in this pass

- Timeout errors are retryable (`transient`), while explicit abort remains `cancelled`.
- Task graph adds terminal `cancelled` state and `cancelTask`.
- Unverified task completion now requires at least one explicit limitation and makes the graph not ready.
- Persisted older workflows are normalized with empty `limitations` instead of crashing.
- Verification task evidence still requires at least one zero-exit item for `verified`.
- Existing dependency validation rejects unknown IDs and cycles; ownership conflicts reject concurrent writes by different agents.
- Cancellation cascades to transitive dependents; terminal tasks cannot be cancelled/rewritten.
- Runner ignores events yielded after host cancellation.
- `idempotent:false` refuses automatic retry of an ambiguous transient failure.

## Remaining gaps

| Gap | Status |
| --- | --- |
| Rich ready/running/waiting/retrying states as first-class persisted states | PARTIAL (readiness/status are derived; planned/in_progress/blocked/failed/verified/complete/cancelled persist) |
| Lease/fencing for multiple concurrent workers | NOT IMPLEMENTED |
| Deadline propagation across nested tasks | PARTIAL (attempt timeout exists; graph-level deadline does not) |
| Cancellation propagation to dependents | PARTIAL (cancel is terminal; dependents remain not-ready) |
| Agent-internal tool-effect interception | NOT IMPLEMENTED |
| Auto-planner / adaptive planning depth | NOT IMPLEMENTED |

## Verification

- `bun test src/workflow` → 33 pass (includes new limitation/cancellation tests).
- CLI/TUI typecheck against v2.4.3 passes.
- No real multi-process worker recovery test exists; mark that claim PARTIAL.
