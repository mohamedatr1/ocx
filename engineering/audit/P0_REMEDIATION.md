> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P0 Remediation Report

Date: 2026-11-28  
Baseline audit: `engineering/audit/` at `913ae17063`  
Fix commit: `adcbf26e04` (`fix(p0): gate remote commands, bind evidence and bound index memory`)

No production data was deleted. The six-target release artifacts were rebuilt and
signed; the Android APK was not rebuilt at that time because no Android source
changed in the P0 slice. Phase 15 later rebuilt the release APK/AAB; the debug APK
remains reused.

## P0-1 — Remote command execution

**Change:** command discovery/execution now requires the explicit, non-default
`commands` scope and `command.execute` capability. `chat` alone is insufficient.
`commands` was added to `ALL_SCOPES` but not `DEFAULT_SCOPES`. The route scope,
protocol fixture, API docs and security docs were updated.

**Evidence:**

- `overlay/packages/cli/src/remote/store.ts`
- `overlay/packages/cli/src/remote/capabilities.ts`
- `overlay/packages/cli/src/remote/server.ts`
- `docs/remote/protocol-v1.json`
- `remote-auth`/`remote-contract`: 15 tests pass, including explicit-scope tests.
- Live signed test: a default paired device receives
  `403 {"message":"Device lacks the commands permission"}`.

**Residual:** command templates can still shell-interpolate for hosts that grant
`commands`; per-command approval is a P1 task. The grant is explicit and the
device must be re-paired after the host policy changes.

## P0-2 — Release identity

**Change:** rebuilt all six targets from `adcbf26e04`, regenerated checksums,
release manifest, SBOM and checksum signature. Added
`scripts/verify-release-identity.ts` (`bun run verify:release`) which binds
manifest buildCommit to source HEAD and checks all artifact hashes/sizes and the
host-reported build.

**Evidence:**

- `bun run build --all --package` succeeded.
- `bun run verify:release` passed for 6 artifacts.
- `ocx-verify-release --release` passed with checksum signature.
- `ocx version --json.build` = `adcbf26e04`.
- Current host binary SHA-256:
  `3bfdb1eaec1459b10887f8f3ed5b2ae5edcd78a5170423d367f703c3d5bd2b0a`.

## P0-3 — Verification evidence integrity

**Change:** `workflow done --evidence` now executes each command in a restricted
environment, records the real exit code, output SHA-256 digest, duration and a
code-tree identity (HEAD + status + binary diff + bounded untracked content).
Review records carry the same tree identity. Completion requires one tree,
successful evidence, approved review for that tree, and no tree change after
evidence. `--exit-code` is deprecated and ignored.

**Evidence (live):**

```text
evidence: echo ok -> exit 0, tree + output digest recorded
review: approved, same tree
changing a file, then completion -> exit 4
"completion blocked: the code tree changed after the recorded evidence"
```

State tests: 5 worktree/evidence tests pass; OCX suite 186 tests pass.

**Residual:** command output is stored as a digest, not a full artifact yet; a
separate evidence-artifact store is P1.

## P0-4 — Documentation reconciliation

Updated active security/remote docs to the explicit `commands` scope, optional
remote listeners, executable evidence, and artifact identity. Historical audit
documents remain marked as baseline. Remaining stale historical text should be
read as history, not current status.

## P0-5 — Index memory bound

**Change:** added `index.maxBuildBytes` (default 768 MiB), tracked parsed-content
bytes and fail with an actionable `index-memory` error before unbounded growth.
This is a safety bound, not the P1 worker/batch performance redesign.

**Evidence:** index test with a 1 MiB bound fails with the expected error and
leaves zero files; current index suite 10 tests pass. Full real-repo build with
8,783 files was not rerun; a cold build remains a P1 performance task.

## Verification summary

- `bun run acceptance`: PASS (9 stages; Android skipped locally, separately
  verified at 24 tests).
- OCX services: 186 pass / 0 fail.
- CLI/remote: 21 pass / 0 fail.
- TUI completion: 3 pass / 0 fail.
- `bun run check`: PASS.
- `bun run verify:release`: PASS.
- `ocx-verify-release --release`: PASS.
- `doctor --full`: 21 ok / 0 error.
- Secret scan: 0 findings / 205 files.

## Remaining P0-adjacent work

- Per-command host approval for remote commands.
- Full worker/streaming indexer with a real-repo RSS/time gate.
- Full evidence output artifact and diff/commit binding.
- Android physical-device and cellular validation.
- Independent security review (hosted CI is green).
