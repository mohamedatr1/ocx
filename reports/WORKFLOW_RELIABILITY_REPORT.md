> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Workflow reliability report

Date: 2026-11-28

## Verified

- Durable workflow state: start/list/status/checkpoint/done/integrate/cancel/resume.
- Ownership conflicts rejected before checkpoint creation and runner start.
- Completion requires current tree evidence + approved review.
- `workflow/runner.test.ts`: success, bounded failure, host cancellation.
- Runner applies bounded attempts, retry delay, no-progress/failure stop,
  adapter cleanup and checkpoint status.
- External runner requires explicit `--yes`; it does not commit/reset.
- `/ocx activity` shows recent workflow state without audit payloads.

## Tests

- Workflow/ports suites: **11 pass / 0 fail**.
- Full OCX suite: **202 pass** (current worktree; full acceptance rerun pending
  final commit binding).

## Limits

- No Git worktree/parallel-agent isolation.
- Retry/resume can duplicate external work if the adapter is not idempotent;
  this is not prevented by a distributed lock.
- Live Codex execution is not CI-verified.
- No formal state-machine property tests; invalid transitions rely on state code
  and unit fixtures.
