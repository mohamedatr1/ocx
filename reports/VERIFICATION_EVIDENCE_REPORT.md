# Verification evidence report

Date: 2026-11-28

## Implemented evidence identity

`scripts/acceptance.ts` v2 records:

- HEAD, branch and dirty flag;
- upstream commit and OCX version;
- per-check command and start timestamp;
- duration, pass/fail, and failure detail.

A result is bound to the recorded HEAD/branch/upstream; it does not silently
certify a different tree. `dirty` is explicit.

## Workflow evidence

- `workflow done --phase done` executes evidence commands, records exit code,
  output digest and a code-tree identity.
- Completion is refused if the latest successful evidence/review does not match
  the current tree.
- Failed evidence blocks completion; failure supersession only applies to a later
  success of the same command.
- Workflow runner cancellation sets a cancelled checkpoint; external failure is
  reported as failed after bounded attempts.

## State vocabulary

PASS, FAIL, SKIPPED, BLOCKED, NOT VERIFIED, STALE. Android is reported as
**SKIPPED**, never folded into PASS. Hosted CI and external reviews are
**BLOCKED**.

## Verified evidence

- Clean-code acceptance at `e364c3c8`: PASS, 253 OCX tests, Android SKIPPED.
- Post-RC targeted suites: 253 OCX tests after dependency/watch additions;
  full acceptance is bound to clean commit `e364c3c8`.
- Release identity: six artifacts verified against `e364c3c8f5`.

## Remaining gap

A stale-result fixture should explicitly mutate source after a pass and assert
that the evidence is rejected. Workflow tree identity covers completion, but
acceptance itself is a point-in-time artifact.
