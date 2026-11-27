# OCX Performance Baseline — Phase 0

- Date: 2026-11-27
- Host: Windows 11 x64, Bun 1.4.5, host TUI/remote/audit workload present
- Binary: `86825981af`
- Status: **baseline only; no optimization claims**
- Raw artifacts: `.cache/ocx-bench.json`, `artifacts/acceptance.json`,
  `artifacts/context-baseline.json`

## Measurement protocol

- Synthetic index fixture: `scripts/bench.ts`, 1,000 TypeScript files + 200
  unsupported files. `--runs=3` samples startup only; build/update each run once.
- Real index fixture: pinned `upstream/` checkout, clean temporary `OCX_HOME`,
  `ocx index build --json`, RSS sampled every 250 ms through `tasklist`.
- Context fixture: `scripts/context-bench.ts`, 200 generated files.
- The host was not isolated; TUI, remote service and audit agents were running.
  Treat absolute values as loaded-host numbers; compare against the same setup.
- Benchmark pollution is a known defect: the synthetic script does not isolate
  `OCX_HOME`, and its non-interactive `index clean` is a no-op. Phase 1 must fix
  this before comparative optimization work.

## Baseline results

| Measurement | P50 / value | Notes |
| --- | ---: | --- |
| `ocx version --json` | 280 ms | 3 runs; P95 379 ms |
| `ocx doctor --json` | 457 ms | 3 runs; P95 505 ms |
| `ocx index status --json` | 463 ms | 3 runs; P95 632 ms |
| 1,000-file build | 5,465 ms | one sampled build |
| 1,000-file update | 2,743 ms | one sampled update |
| 1,000-file peak RSS | 210,220 KiB | sampled |
| 4 concurrent `version` | 1,720 ms wall | no failures |
| Overlay-repo cold build (180 files) | 4,993 ms | peak 273,328 KiB |
| Upstream cold build (8,778 files) | **339,150 ms** (earlier) | peak 1,202,744 KiB |
| Upstream cold build (8,783 files, current host) | **441,885 ms** | 444,197 ms wall; peak 1,195,740 KiB; loaded host |
| Upstream symbols | 179,773 | 20.5 symbols/file |
| Context full estimate | 23,224 tokens | 200-file fixture |
| Context packed estimate | 43 tokens | target recall 1.0 |
| 10-task context baseline | 454 full / 80 budget | 9/10 required files |

## Provisional targets

These are proposed after measuring the baseline; they are not achieved.

| Target | Provisional |
| --- | --- |
| 8,778-file cold build | ≤ 120 s first milestone; ≤ 60 s stretch |
| 8,778-file peak RSS | ≤ 512 MiB |
| 1,000-file update after one edit | ≤ 500 ms |
| Startup P95 (`version`/`doctor`/index status) | ≤ 300 / 400 / 400 ms |
| Context cache invalidation | deterministic under WAL |
| Token accounting | tokenizer-calibrated or conservative, never silently undercount |
| Watch deletion | no stale files after tracked deletion |

Targets must be re-baselined after the Phase 1 correctness fixes; a loaded-host
measurement cannot be compared to an isolated one.

## Bottleneck hypotheses

- Sequential enumerate/stat/read/hash/parse/write, no phase timings.
- Regex token scan plus Babel AST walk for every TS/JS file.
- Duplicate `stat`/`lstat` per file and hashing even on full builds.
- Unbounded in-memory `parsed`/`extracted` retention; 1.2 GB peak observed.
- FTS content duplication and unindexed path deletes.
- `index update` scans the whole tree and reloads all known symbols/test links.
- Watch misses deletions because `changedFiles` excludes `D`.
- Context reads raw SQLite with a schema-incompatible symbol query and
  WAL-insensitive mtime cache key.

See `PERFORMANCE_RESULTS.md` and the audit for file references.
