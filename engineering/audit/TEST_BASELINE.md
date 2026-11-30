> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Test Baseline

Generated from commands executed during this audit. All tests were run on the
current checkout; no production source was modified.

## Environment

- Windows 11 x64 (10.0.26300), Bun 1.4.5, Node 24.14.1
- ~7 GiB RAM, loaded workstation (TUI/remote/audit processes may be present)
- Repository HEAD `913ae1706355bacfa961a489dfec95bedd5325b7`
- Host binary build string `dev-usage` (evidence mismatch; see release audit)

## Commands and results

| Command | Result | Notes |
| --- | --- | --- |
| `bun run check` | PASS | separation, repo, imports, 19-patch ownership, identity |
| `bun run acceptance` | PASS | 9 stages, 80.6 s; Android skipped (Gradle not on PATH) |
| `bun test --cwd upstream/packages/ocx` | 184 pass, 0 fail | 1,495 expectations, 47 files, 4.07 s alone |
| `bun test --cwd upstream/packages/cli test/remote-auth.test.ts test/remote-contract.test.ts test/ocx-contract.test.ts test/ocx-tui.test.ts` | 20 pass, 0 fail | 121 expectations, 3.35 s |
| `bun test --cwd upstream/packages/tui test/ocx-complete*.test.tsx` | 3 pass, 0 fail | 4 expectations, 5.53 s |
| Android clean `assembleRelease`, `bundleRelease`, `testDebugUnitTest` | PASS | 24 tests, 0 failures; signed APK/AAB |
| `ocx doctor --full --json` | 21 ok, 0 warning, 0 error, 12 info | DB quick checks ok |
| `ocx security secrets overlay scripts --json` | 0 findings / 205 files | no values printed |
| `bun run license:audit --strict` | 18 allowed, 0 review, 0 missing | report restored after regeneration |
| `bun run bench --runs=1 --files=1000` (via acceptance) | PASS | build 3,578 ms; update 710 ms; RSS 173,376 KiB |
| `bun run context:bench` (via acceptance) | PASS | synthetic: 23,224 -> 43 estimated tokens; recall 1.0 |

## Known environment failures / limits

- Parallel `bun test` runs (OCX + CLI + TUI at once) caused a Bun segmentation
  fault on this loaded host; sequential runs passed. CI should serialize and
  bound memory.
- Android tests were not run by `acceptance` because Gradle is not on PATH; the
  separately configured clean Gradle build passed.
- Full upstream CLI/TUI suites were not rerun; prior baseline records
  environment-sensitive askpass/service/PTY/path failures.
- The 8,783-file real index was not rerun in this audit (≈7 minutes+); its
  reported 444 s/1.2 GiB result is from a prior loaded-host run.
- Human voice corpus, physical Android/cellular, macOS/Linux/ARM
  native execution, external security review: **Not Tested / Blocked**.

## Interpretation

A green suite proves the tested paths on this host. It does not prove external
project compatibility, crash safety, physical Android behavior, or production
security. Do not use test counts as a production-readiness percentage.
