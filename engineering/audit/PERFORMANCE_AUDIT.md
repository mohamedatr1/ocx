> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Performance Audit

> **P0 remediation status (2026-11-28):** the P0 findings in this audit were
> addressed in commit `adcbf26e04`; see [`P0_REMEDIATION.md`](P0_REMEDIATION.md).
> The findings below remain the historical audit baseline.

## Environment

- Windows 11 x64, 8 logical CPUs (`nproc`-equivalent host; Intel UHD class)
- ~7 GiB RAM (loaded workstation)
- Bun 1.4.5, Node 24.14.1
- Host binary: `artifacts/ocx-windows-x64/bin/ocx.exe`, 242 MiB
- Android APK: ~35 MiB
- Measurements are engineering observations, not universal budgets.

## Current measurements

| Metric | Value | Method |
| --- | ---: | --- |
| `version` startup P50 | 462 ms | `bun run bench --runs=1 --files=1000` |
| `doctor` P50 | 487 ms | same |
| `index status` P50 | 596 ms | same |
| 1,000-file cold build | 3,578 ms | same |
| 1,000-file update | 710 ms | same |
| 1,000-file peak RSS | 173,376 KiB | sampled by bench |
| 4 concurrent `version` calls | 774 ms wall | bench |
| Binary size | 242 MiB | `ls` |
| Remote companion idle | 70 MiB working set / 221 MiB private | PowerShell |
| Upstream service idle | 401 MiB working set / 895 MiB private | PowerShell |
| Full `doctor --full` | 2.7 s wall here | time/execution |

Recorded real-repository result (not rerun in this audit; loaded host):

| Metric | Value |
| --- | ---: |
| Eligible/indexed files | 8,783 / 8,783 |
| Symbols | ~179,830 |
| Wall / internal | 444,197 / 441,885 ms |
| Peak RSS | 1,195,740 KiB |
| Enumerate / read / parse | 22.0 s / 194.8 s / 54.6 s |
| Transaction / refs / tests | 225.0 s / 70.4 s / 41.5 s |

Earlier 233.9 s and 339 s results are not comparable because host load and code
state differed. Treat 444 s/1.2 GiB as a loaded-host baseline.

## Bottlenecks

1. **Single-process build.** Reads use 16-way concurrency, but parsing, FTS
   inserts, refs and test links remain serialized. The transaction dominates.
2. **Memory retention.** Parsed content/symbols are collected before writes;
   the real run reaches >1.1 GiB. There is a 512 MiB read cap but no hard RSS
   cap or batch flush.
3. **FTS churn.** Full builds delete/reinsert FTS rows; per-file deletes use
   `project_id`/`path` predicates that are not the ideal stable key.
4. **Global passes.** Refs and test-link rebuilds process the whole project on
   each build; incremental path reduces read/enumerate work but not all phases.
5. **Polling watch.** 2 s `changedFiles` polling; non-Git projects do not detect
   changes after the initial build.
6. **Android/server latency.** Remote tunnel round trips dominate UI; home fan-out
   was reduced, but no physical network benchmark exists.
7. **No performance gates.** Acceptance does not fail on build/RSS/latency
   regression; no CPU or DB-size metrics.

## Proposed budgets (to validate, not current claims)

- 1k fixture: build ≤2 s, update ≤500 ms, peak RSS ≤200 MiB.
- Real 8.8k fixture: cold ≤120 s, peak RSS ≤512 MiB (stretch), update ≤3 s.
- Startup P50 ≤300 ms; idle remote ≤100 MiB working set.
- Context retrieval P95 ≤100 ms; no task-quality regression.
- Add P50/P95 CPU, RSS, DB/FTS size and cancellation latency to `bench`.

## Recommendations

- Batch/stream extraction and writes; cap in-flight parsed bytes; add
  cancellation between batches.
- Move refs/test-link passes to bounded bulk queries keyed by stable IDs.
- Run cold/warm/update/watch on the same fixture with host load recorded.
- Keep heavy capabilities optional; do not add service processes without
  measured latency/consistency benefit.
