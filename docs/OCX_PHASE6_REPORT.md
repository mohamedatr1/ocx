# OCX Phase 6 — Execution Gate Start

- Date: 2026-11-28
- Status: **IN PROGRESS** (core gate wired)
- Host build: pending the next build
- Audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

## Landed

| Capability | Implementation | Evidence |
| --- | --- | --- |
| Evidence records | command/test/review entries with exit code, timestamp and summary | workflow state tests |
| Independent review record | approved/rejected findings persisted with workflow | workflow state tests |
| Completion gate | cannot move to `done` without successful latest evidence and approved review | `completionReadiness`, `completeWorkflow` |
| Failure supersession | a later successful run of the same command supersedes an earlier failure; unrelated failures still block | workflow tests |
| Durable state | evidence/review round-trip in workflow JSON | load/save tests |

## CLI gate landed

`workflow done --phase done` executes repeatable `--evidence` commands in a
restricted environment, records real exit codes, output digests and a code-tree
identity, and refuses `done` unless latest successful evidence and an approved
review for the same tree satisfy `completionReadiness`. `--exit-code` is
deprecated and ignored.

## CLI smoke evidence

A real host smoke test confirmed:

- `workflow done --phase done` without evidence/review fails with exit 4;
- `--evidence "echo ok" --review-approved` executes the command and completes;
- changing the tree after evidence makes the next completion fail with exit 4.

## Honest limits

- Evidence/review are wired to the CLI `done` path, not the real agent runner or
  TUI.
- Diff/Git intelligence and automated review findings are not implemented.
- No end-to-end autonomous execution with permissions yet.
- Existing `workflow done`/`integrate` commands do not yet enforce the new gate.

## Next Phase 6 slices

1. Add `workflow evidence` and `workflow review` CLI/TUI commands (requires
   registration patch).
2. Make `workflow done`/`integrate` enforce `completionReadiness`.
3. Record changed files, diff summary and command output artifacts.
4. Integrate the real runner with explicit approval boundaries, retry/cancel and
   post-run verification.
5. Add Git diff/impact/commit-suggestion and safe rollback utilities.
