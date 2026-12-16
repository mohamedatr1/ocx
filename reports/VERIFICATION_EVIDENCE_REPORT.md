# Verification evidence report

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Exact acceptance: `251b3d9a402b28a8de57f149b0977e085b65dfad`  
Artifact build: `251b3d9a40`

## Evidence identity

`scripts/acceptance.ts` v2 records:

- HEAD, branch and dirty flag;
- upstream commit and OCX version;
- per-check command and start timestamp;
- duration, pass/fail and failure detail.

A result is bound to the recorded HEAD/branch/upstream and does not certify a
different tree. `dirty` is explicit.

## Verification states

`quality/verification.ts` records command, args, exit code, duration, timeout,
output digest, commit, current tree ID, recorded tree ID, timestamp, platform/
architecture/runtime, required flag and reason.

States: **VERIFIED, FAILED, NOT_VERIFIED, BLOCKED, SKIPPED, STALE**.

- required checks must all be VERIFIED;
- timeouts are BLOCKED;
- missing/not-applicable checks are SKIPPED;
- a pass without a recorded tree is NOT_VERIFIED;
- a pass whose tree changed is STALE;
- partial success never becomes success.

## Workflow evidence

- `workflow done --phase done` executes evidence commands and records exit code,
  output digest and code-tree identity.
- Completion is refused unless latest successful evidence/review matches the
  current tree.
- Runner cancellation/failure are distinct; bounded retries do not erase the
  failure.
- `workflow task verify` routes execution through the authorized executor and
  applies an idempotency journal.

## Verified evidence

- Clean acceptance at `251b3d9a40`: PASS, 270 OCX tests; Android skipped locally, Android companion PASS in hosted CI.
- `bun run check`: PASS, 27 patches, identity checks.
- `verify:release`: six artifacts verified against build `251b3d9a40`; local checksum signature verified with the project-local key.
- Hosted CI: run `46527195985`, 9/9 jobs; hosted six-target build `46520462724` PASS.
- External validation: BLOCKED (`reports/external-validation.json`).
- Stale-evidence and partial-success test fixtures exist.

## Remaining gap

Acceptance itself is point-in-time; workflow evidence is tree-bound, but no
persistent external acceptance service revalidates after every later commit.
Hosted CI is green (run `46527195985`, 9/9 jobs); hosted release built six targets and passed verify (run `46520462724`). Independent review remains an external blocker.
