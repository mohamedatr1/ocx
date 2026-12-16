> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 3 — Performance Instrumentation Start

- Date: 2026-11-27
- Status: **IN PROGRESS**; instrumentation only, no speedup claim yet
- Host build: `dbf694de24`
- Baseline: [`performance/PERFORMANCE_BASELINE.md`](performance/PERFORMANCE_BASELINE.md)

- Historical phase source: `414e9610c8`; measurements/build ids below are historical Phase snapshots.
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

## Current 1,000-file run (instrumented host `aaadddd0e3`)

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
enumerate was high because `index update` enumerated/statted the whole tree;
that path is now incremental.

## Incremental update result (host `dbf694de24`)

`index update` now receives Git-changed paths (renames split into delete/add).
The 1,000-file fixture update changed from whole-tree enumeration to:

| Phase | Before | After |
| --- | ---: | ---: |
| Enumerate | 1,048 ms | 222 ms |
| Read | 90 ms | 1 ms |
| Parse | 7 ms | 6 ms |
| Transaction | 19 ms | 29 ms |
| Wall | 1,907 ms | 1,919 ms |

The phase work is substantially smaller; the wall time is now dominated by
process startup/CLI initialization rather than index scanning. Do not claim a
wall-clock speedup from this run alone.

Cold build on the same loaded host: 5,646 ms (enumerate 1,972, read 966,
parse 887, transaction 1,601). Host load varied; no cold speedup claim.

## Next optimization slices

1. Avoid duplicate `stat`/`lstat` and hash work on full builds. (lstat reuse
   landed; hash reuse still open.)
2. Update/watch enumerate changed paths (landed); test links now build from one
   import query instead of an N+1 query per test. All-symbols ref rebuild remains.
3. Batch/stream extraction with bounded workers; cap memory and add phase
   assertions to acceptance.
4. Re-key FTS deletes by stable IDs; run `ANALYZE`/`PRAGMA optimize`.
5. Re-run real 8,778-file cold/warm/update/watch measurements and record
   before/after.

No optimization is declared successful until the same protocol shows a
measurable improvement without index-correctness regressions.


## Real upstream cold build (current host `dbf694de24`)

Fresh `OCX_HOME`, pinned `upstream/` checkout, host TUI/remote running:

| Metric | Value |
| --- | ---: |
| Files / symbols | 8,783 / 179,830 |
| Wall | 444,197 ms |
| Internal duration | 441,885 ms |
| Peak RSS | 1,195,740 KiB |
| Enumerate | 22,026 ms |
| Read | 194,828 ms |
| Parse | 54,580 ms |
| Transaction | 225,024 ms |
| Refs | 70,376 ms |
| Test links | 41,494 ms |

This is a loaded-host observation and is worse than the earlier 339 s run. It
does not prove a regression or improvement; it does show that cold indexing and
peak memory remain the dominant Phase 3 problem. Refs/test links occur inside
the transaction and overlap its total.


## Full-build durability optimization

Full builds are derived-index rebuilds, so the builder temporarily uses
`PRAGMA synchronous=OFF` and restores the previous durability setting afterward.
Incremental updates keep normal durability.

Three 1,000-file runs on the current host:

| Run | Build | Update | Build transaction | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1,523 ms | 560 ms | 382 ms | 181,864 KiB |
| 2 | 1,518 ms | 556 ms | 393 ms | 183,604 KiB |
| 3 | 1,527 ms | 569 ms | 403 ms | 179,464 KiB |

This is a meaningful synthetic improvement versus the earlier 4–5 s builds, but
the host load differs and no real 8,783-file before/after claim is made yet.


## Bounded concurrent reads

File reads and hash preparation now run with at most 16 in-flight reads; parsing
and SQLite writes remain serialized. Three 1,000-file runs:

| Run | Build | Update | Read phase | Transaction | Peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,570 ms | 595 ms | 136 ms | 445 ms | 164,212 KiB |
| 2 | 1,621 ms | 687 ms | 143 ms | 447 ms | 167,268 KiB |
| 3 | 1,629 ms | 611 ms | 131 ms | 470 ms | 178,612 KiB |

This is a modest improvement over the sequential read path (about 153 ms) and
lowers observed peak RSS. It does not yet address the real-repository cold-build
or FTS/transaction target.
