# OCX Performance Evidence — Phase 8

Date: 2026-11-30  
Status: **PARTIAL**; budgets and repeated measurements pass on synthetic fixtures,
but no optimization change was required and real-repository transaction/refs
profiling remains open.

## Method

`bun scripts/index-scale.ts <files> <iterations>` creates a synthetic TypeScript
fixture, removes the index database before each run, performs a full index, then
measures:

- full-build wall time and phase timings;
- open/startup latency;
- incremental refresh of one changed file;
- 100 file-search and 100 symbol-search samples;
- process max RSS.

Each size was run three times on the same host. Builds are sequential; later runs
benefit from OS page cache, so `warmMs` is not a fresh-cache measurement.

## Results

| Files | Build p50 | Build p95 | Peak RSS | Incremental p95 | File search p95 | Symbol search p95 | Budget |
|---:|---:|---:|---:|---:|---:|---:|---|
| 1,000 | 718 ms | 917 ms | 101.1 MB | 90 ms | 0.13 ms | 0.17 ms | PASS |
| 10,000 | 6.86 s | 8.33 s | 127.2 MB | 141 ms | 0.14 ms | 0.18 ms | PASS |
| 50,000 | 33.9 s | 40.0 s | 263.2 MB | 344 ms | 0.14 ms | 0.18 ms | PASS |

50k phase p50: enumerate 23.6 s, read 6.86 s, parse 1.63 s, transaction 3.61 s,
refs 0.35 s, symbols 0.61 s, file FTS 0.24 s. Startup p50 was 16–19 ms.

## Budgets

- 1k: build p95 ≤ 5 s, RSS ≤ 512 MiB;
- 10k: build p95 ≤ 20 s, RSS ≤ 768 MiB;
- 50k: build p95 ≤ 90 s, RSS ≤ 1024 MiB;
- query p95 ≤ 50 ms, incremental p95 ≤ 2–3 s.

All measured sizes pass. No optimization was applied because no budget was
violated; the dominant 50k cost is non-git enumeration, which is not necessarily
representative of git-backed repositories.

## Honest limits

- Synthetic files contain one symbol each and no imports/refs; real repositories
  are slower and were measured separately at ~113 s for 8.8k files in Phase 0.
- Three runs are enough for a local check, not a statistically rigorous p95.
- RSS is process max RSS, not retained heap; it is cumulative across a run.
- No before/after optimization claim is made.
- Real-repository transaction/refs optimization remains open.
