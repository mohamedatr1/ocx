> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Workflow and evidence report

Date: 2026-11-28

## Evidence

`acceptance.ts` v2 records HEAD/branch/dirty/upstream/version plus each command
and timestamp. Workflow completion requires current-tree evidence and approved
review; failed evidence blocks completion.

## Tests

- Workflow/ports: **11 pass**.
- Runner: success, bounded failure, cancellation.
- Acceptance: **204 tests** on clean `0ee84aa`; Android SKIPPED.

## Limits

- No dedicated stale-evidence test that mutates source after a pass and asserts
  the record is rejected; workflow tree identity covers completion, but
  acceptance artifacts are point-in-time.
- No distributed lock prevents duplicate external work on resume/retry.
- No worktree/parallel-agent isolation.
- External adapter failure is reported, not retried indefinitely.
