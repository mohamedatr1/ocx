> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`; exact acceptance `251b3d9a40`; hosted CI `46527195985` PASS (9/9); hosted six-target build `46520462724` PASS; local artifacts project-key signed. Physical Android, human corpus, independent review, public signing ownership and real vendor remain blocked. Historical statements below are retained.

> **Historical report.** Current status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `reports/FINAL_REPORT.md`.

# Post-RC baseline snapshot

Date: 2026-11-28  
Repository: `F:/ocx-standalone`  
Branch: `main`  
Commit at baseline: `a86b15a5f8c6a5c4401445abcc0ac052cb912c33`  
Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`)

## Release identity

- Product version: `1.0.0-rc.1`
- Host build: `7cbbd386dd`
- Host binary: `artifacts/ocx-windows-x64/bin/ocx.exe`
- Host SHA-256: `39905cbba5597c9f29a09ead03e178d14c0c7975e737a0d739e3e9699678a1ac`
- Worktree at start: clean
- Patch count: 21
- `bun run check`: pass at baseline
- Release identity: six artifacts verified before this work

## Tracker and report discrepancies

| Source | Claim | Discrepancy |
| --- | --- | --- |
| `docs/PLAN_MISSION.md` | 64/69, 0 engineering open | P6 dependency reachability/license policy and P7/P8 listed engineering limits remain |
| `reports/FINAL_REPORT.md` | targeted suites after P4-P8; full acceptance predates them | Full acceptance has not been rerun on `a86b15a`/`7cbbd386dd` |
| `docs/OCX_MASTER_TRACKER.md` | Phase 3 still in progress; Phase 6 core done | Tracker is a mixed historical/current view; phase statuses need normalization |
| `docs/audit/COMPLETION_AUDIT.md` | 64/69, 5 external gates | Historical snapshot; retained with a status note |

## Test and benchmark inventory

- `scripts/acceptance.ts` runs static checks, OCX unit suite, egress/fuzz, remote auth/contract, CLI contract/TUI, prompt completion, synthetic 1,000-file index benchmark and context baseline; Android is skipped unless Gradle is present.
- `scripts/bench.ts` measures version/doctor/index-status startup, synthetic index build/update and concurrency.
- `scripts/context-bench.ts` measures retrieval.
- No script profiles the real 8,783-file upstream workload.
- The host had ~12 GB free; measurements are on a loaded Windows workstation.

## Baseline limitations

- This baseline predates hosted CI; current GitHub Actions run `46527195985` is green (9/9).
- Human voice corpus, physical Android/cellular, independent security/speech review and public trust channel are unavailable.
- Baseline profiling is single-host and not an isolated performance lab.
