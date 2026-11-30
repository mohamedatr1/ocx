> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P1 Remediation Progress

Date: 2026-11-28  
P1 code commit: `597a1a11fe`  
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

### Reliability tests

- Aborted builds fail before any file rows are written; index remains unchanged.
- Failed migrations close the SQLite handle, preserve the previous schema and
  leave a backup. `storage/db.test.ts` passes.
- Benchmark-only index projects were removed with
  `scripts/prune-benchmark-index.ts --yes` (only temp roots matching benchmark
  prefixes).

Index suite: 11 pass; storage recovery: 1 pass.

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
| P1-7 | Crash/power-loss recovery proof for updater and migrations | Partial | migration failure now closes the DB and preserves schema; update power-loss recovery unproven |
| P1-8 | Historical benchmark-project cleanup and DB hygiene | Done | `scripts/prune-benchmark-index.ts` removed only temp benchmark projects; benchmark runs use a temporary OCX_HOME |

## Verification

- `bun run acceptance`: PASS (9 stages; Android skipped locally, Android companion in hosted CI); 24
  tests from the current Android tree).
- OCX services: 189 pass / 0 fail.
- Core context: 3 pass / 0 fail.
- CLI/remote: 21 pass / 0 fail.
- `bun run check`: PASS.
- `bun run verify:release`: PASS.
- `ocx-verify-release --release`: PASS.
- Six-target release rebuilt from `597a1a11fe`; host hash:
  `1cfb585f63a8393aa620ded695d3d176a263b2e36f3c0304aeadb81aa54bb560`.

P1 is not fully closed. The next safe slice is the external corpus/fault harness
and adapter boundary; do not mark P1-1/P1-3/P1-5 done without evidence.
