# Verification evidence report

Date: 2026-11-30  
Exact acceptance: `c58279075c1374b95ca621346fae5e74229ec2f3`  
Artifact build: `3a8f62c081`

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

- Clean acceptance at `c58279075c`: PASS, 267 OCX tests; Android skipped locally, Android companion PASS in hosted CI.
- `bun run check`: PASS, 27 patches, identity checks.
- `verify:release`: six artifacts verified against build `3a8f62c081`; local checksum signature verified with the project-local key.
- Hosted CI: run `46527195985`, 9/9 jobs; hosted six-target build `46520462724` PASS.
- External validation: BLOCKED (`reports/external-validation.json`).
- Stale-evidence and partial-success test fixtures exist.

## Remaining gap

Acceptance itself is point-in-time; workflow evidence is tree-bound, but no
persistent external acceptance service revalidates after every later commit.
Hosted CI is green (run `46527195985`, 9/9 jobs); hosted release built six targets and passed verify (run `46520462724`). Independent review remains an external blocker.
