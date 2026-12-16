# OCX Verification Engine — Phase 5

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Status: **PARTIAL**.

## States and evidence

`quality/verification.ts` defines six states:

`VERIFIED`, `FAILED`, `NOT_VERIFIED`, `BLOCKED`, `SKIPPED`, `STALE`.

Each evidence item records:

- check name, command, argv and real exit code;
- duration, timeout and output digest;
- commit, tree digest and recorded tree digest;
- timestamp, platform, architecture and Node/Bun version;
- required flag and reason.

A required check is a pass only when its state is `VERIFIED`. Partial success is
not success: one failed, skipped, blocked, not-verified or stale required item
makes the aggregate non-OK.

- Timeouts are `BLOCKED`.
- A missing executable or not-applicable check is `SKIPPED`.
- A passing check with no recorded tree is `NOT_VERIFIED`.
- A passing check whose tree changed during/after execution is `STALE`.
- `staleEvidence` re-checks persisted evidence against the current tree.

## CLI integration

`ocx verify` now captures the tree before and after checks, emits verification
states in human and JSON output, and does not use the legacy partial-success
summary as its verdict. Stale evidence produces a distinct state and exit code 4.

## Review aid

`quality/review.ts` scans **added diff lines only** for debugger statements,
TODO/FIXME markers, debug logging, dynamic eval, process execution and empty
catches. This is deterministic review assistance, not an independent human
review.

## Exit evidence status

- Stale-evidence fixture: covered by `quality/verification.test.ts`.
- Distinct states in CLI/JSON: integrated.
- Recorded command/exit/tree/environment/timestamp: integrated.
- Partial failure cannot become success: aggregate test.
- Project-aware check selection: existing detector runs all detected checks;
  impact analysis adds notes but does not reduce required checks. Full
  changed-test selection remains open.
- Independent diff review: review aid exists; no independent human review has
  been recorded.
- Regression test requirement: policy documented, not mechanically enforced.

## Remaining risks

- Tree identity includes tracked diff and status names; untracked file contents
  are not hashed.
- Checks may mutate ignored artifacts without changing tree identity.
- No model-outcome evaluation of verification quality.
- Review rules are heuristics and can produce false positives/negatives.
