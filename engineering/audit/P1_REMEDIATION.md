# P1 Remediation Progress

Date: 2026-11-28  
P1 code commit: `2f67310f17`  
Release artifacts rebuilt from that commit with six targets.

This report distinguishes completed work from P1 items that remain open. It is
not a claim that every P1 roadmap task is complete.

## Completed in this slice

### P1-6 — Non-Git watch correctness

Added `overlay/packages/ocx/src/index/watch.ts` and wired it into
`ocx index watch`. Non-Git projects now compute a bounded size/mtime tree
signature and rebuild when files are added, edited or removed. Ignored paths and
symlinks are excluded. Test: `watch.test.ts` (1 pass).

Git watch remains changed-path based; deletion handling is covered by existing
index tests.

### P1-1 — Context evidence deduplication

Production context selection now de-duplicates identical file, symbol and memory
evidence before applying the token budget. This prevents duplicate FTS rows from
inflating context. Test: `overlay/packages/core/test/ocx-context.test.ts`
(3 pass, including duplicate FTS rows).

Still open: the production selector is not yet the same `packContext` pipeline
used by benchmarks, token counts remain estimates, and task-answer quality is not
measured.

### P1-4 — Remote command denial audit

Denied command requests now emit `remote.command.denied` with device, path and
scope/capability reason. The explicit `commands` scope from P0 remains required.
Existing 15 remote auth/contract tests pass.

Still open: per-command host approval, Android physical/accessibility validation
and live SSE cross-scope coverage.

### Reliability test

Added an aborted-build test: cancellation fails before any file rows are written,
leaving the index unchanged. Index suite: 11 pass.

## Existing P1 work retained

- P0 release identity (`bun run verify:release`) and signed six-target artifacts.
- Workflow evidence tree/output binding and stale-tree rejection.
- `index.maxBuildBytes` fail-safe bound.
- Existing benchmark isolation: `scripts/bench.ts` uses a temporary `OCX_HOME`
  and cleans it up.

## Remaining P1 items

| ID | Item | Status | Why open |
| --- | --- | --- | --- |
| P1-1 | Production context == benchmarked pipeline; exact provider tokens/task quality | Partial | selector dedupe only; no exact tokenizer/task benchmark |
| P1-2 | Impact-driven verification and complete stale-evidence matrix | Partial | impact remains heuristic; no external corpus |
| P1-3 | External repository corpus and fault-injection suite | Open | needs pinned repositories, ENOSPC/crash/power-loss harness |
| P1-4 | Per-command host approval, Android physical/accessibility | Partial | scope gate only; no device or approval UI |
| P1-5 | `ocx-compat-opencode` adapter isolation | Open | CLI/TUI/core still import private host surfaces |
| P1-6 | Worker/backpressure and watch resource budgets | Partial | polling signature; parsing/writes still serialized |
| P1-7 | Crash/power-loss recovery proof for updater and migrations | Partial | artifact identity only |
| P1-8 | Historical benchmark-project cleanup and DB hygiene | Open | temporary projects remain in the local index DB; code benchmark path is isolated |

## Verification

- `bun run acceptance`: PASS (9 stages; Android skipped locally, separately 24
  tests from the current Android tree).
- OCX services: 188 pass / 0 fail.
- Core context: 3 pass / 0 fail.
- CLI/remote: 21 pass / 0 fail.
- `bun run check`: PASS.
- `bun run verify:release`: PASS.
- `ocx-verify-release --release`: PASS.
- Six-target release rebuilt from `2f67310f17`; host hash:
  `066d0862b5ac03f5ce9e9a9a75ff827e9d72367064434c7df0bb932621797847`.

P1 is not fully closed. The next safe slice is the external corpus/fault harness
and adapter boundary; do not mark P1-1/P1-3/P1-5 done without evidence.
