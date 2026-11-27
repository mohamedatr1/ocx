# OCX Phase 3 — Performance Instrumentation Start

- Date: 2026-11-27
- Status: **IN PROGRESS**; instrumentation only, no speedup claim yet
- Host build: `aaadddd0e3`
- Baseline: [`performance/PERFORMANCE_BASELINE.md`](performance/PERFORMANCE_BASELINE.md)

## Landed

`buildIndex` now returns `phasesMs`:

- enumerate — tree/worktree listing and filtering;
- read — stat/read/hash loop;
- parse — extraction calls (subset of the transaction);
- transaction — SQLite transaction wall time;
- refs — known-symbol/reference pass (inside transaction);
- testLinks — persisted test-link rebuild (inside transaction).

`scripts/bench.ts` records `buildPhasesMs` and `updatePhasesMs` in
`.cache/ocx-bench.json`.

## Current 1,000-file run

| Measure | Build | Update |
| --- | ---: | ---: |
| Wall | 4,393 ms | 1,907 ms |
| Enumerate | 1,484 ms | 1,048 ms |
| Read | 545 ms | 90 ms |
| Parse | 661 ms | 7 ms |
| Transaction | 1,336 ms | 19 ms |
| Refs | 124 ms | 2 ms |
| Test links | 4 ms | 1 ms |
| Peak RSS | 206,580 KiB | — |

Phases overlap: parse/refs/test links occur inside the transaction. Update
enumerate is high because `index update` still enumerates/stats the whole tree;
this is the first Phase 3 target.

## Next optimization slices

1. Avoid duplicate `stat`/`lstat` and hash work on full builds.
2. Make update/watch enumerate only changed paths and avoid the all-symbols/
   all-test-link rebuild.
3. Batch/stream extraction with bounded workers; cap memory and add phase
   assertions to acceptance.
4. Re-key FTS deletes by stable IDs; run `ANALYZE`/`PRAGMA optimize`.
5. Re-run real 8,778-file cold/warm/update/watch measurements and record
   before/after.

No optimization is declared successful until the same protocol shows a
measurable improvement without index-correctness regressions.
