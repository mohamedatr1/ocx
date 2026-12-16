> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 6 — Execution Gate Start

- Date: 2026-11-28
- Status: **DONE (core scope)** — gate, durable state and bounded external runner landed; worktree isolation remains open
- Historical phase build: `414e9610c8`; measurements may predate later fixes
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

## Runner and TUI integration

- `ocx workflow run ID --agent codex --yes` uses the bounded runner with
  ownership preflight, retry/no-progress stopping, cancellation and checkpoint
  status.
- `/ocx workflow run` is listed in TUI help; `/ocx activity` shows recent
  workflow/audit state.
- The runner never commits, resets, or performs destructive actions.

## Honest limits

- Evidence/review remain explicit CLI gates; the external runner does not
  automatically produce review approval.
- Diff/Git intelligence and automated review findings are not implemented.
- Git worktree/parallel-agent isolation is not implemented.
- The experimental Codex adapter requires a local executable/login and is not
  CI-verified.
