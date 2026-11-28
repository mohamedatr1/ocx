# Testing and Compatibility Audit

## Current test inventory

- **OCX services:** 71 `*.test.ts` files in the overlay; 184 tests / 1,495
  expectations pass when run alone (`bun test --cwd upstream/packages/ocx`).
- **CLI + remote:** 20 tests / 121 expectations pass (contract, TUI command,
  remote auth/contract).
- **TUI completion:** 3 integration tests pass.
- **Android:** 24 JVM/Robolectric tests pass in a clean build, including stop UI,
  busy-state model, interrupt request, protocol, pairing, screenshots.
- **Acceptance:** `bun run acceptance` passed 9 stages in 80.6 s; Android skipped
  because Gradle was not on PATH, then verified separately.
- **Static/security:** `bun run check` pass, `doctor --full` 21 ok/0 error,
  license audit 18 allowed, secret scan 0/205.

## Quality assessment

**Strong:** tests exercise real SQLite, real subprocesses, real argv execution,
redaction, timeouts, protocol fixtures and Compose UI semantics. Negative cases
exist for missing executables, timeouts, zero executed checks, private roots,
deletion/rename, secret rejection and stale FTS rows.

**Weak / missing:**

- No external-repository corpus (only synthetic fixtures and the pinned upstream
  checkout history).
- No fault-injection suite for crashes, power loss, ENOSPC, read-only files,
  changing files, concurrent indexing or update interruption.
- No performance thresholds in CI; acceptance records numbers but does not fail
  on regression.
- No physical Android/cellular/accessibility/font-scale test.
- No hosted CI evidence in this environment.
- Remote live integration is opt-in; command-shell negative tests are absent.
- Native-mode behavior lacks a full regression matrix.
- Full upstream CLI suite has known Windows environment failures (recorded
  separately); no clean-runner resolution here.

## Observed test-runner instability

Running three Bun suites concurrently on this loaded 7 GiB workstation produced
a Bun segmentation fault; running the OCX suite and TUI suite separately passed
(184 and 3 tests). This is an environment/runner limitation, not reproduced as a
product failure. CI should serialize suites and record memory limits.

## Required external matrix

Small/medium/large repos; monorepos; TS/JS, Python, Rust, Go, Java/C++; large
Git history; symlinks; generated files; nested repositories; worktrees; invalid
encoding; read-only files; missing tools; network interruption; corrupted cache;
interrupted index/update; resource exhaustion. Store repository revisions and
expected assertions; do not use only synthetic fixtures.

## Verdict

The testing culture is a major strength, but the matrix is still
**implementation/regression-focused**. It does not yet prove external-project
compatibility, crash safety, or physical Android quality.
