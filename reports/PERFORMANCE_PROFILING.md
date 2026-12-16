> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Performance profiling — real upstream index

Date: 2026-11-28  
Repository: `upstream/` at `6f0514052a3c859894ad01bb14cc14dda1e44b96`  
Host: Windows x64, 8 GB RAM, loaded workstation, ~12 GB free disk  
Runtime: Bun 1.4.5 / OCX `1.0.0-rc.1`

## Baseline (compiled release binary `7cbbd386dd`)

Fresh `OCX_HOME`, full `ocx index build` in `upstream/`:

| Metric | Run A | Run B |
| --- | ---: | ---: |
| Files | 8,803 | 8,803 |
| Symbols | 180,111 | 180,111 |
| Total | 235.7 s | 128.1 s |
| Enumerate | 21.0 s | 21.5 s |
| Read | 60.4 s | 3.5 s |
| Parse | 50.5 s | 30.0 s |
| Transaction | 154.3 s | 103.0 s |
| Refs (inside transaction) | 36.4 s | 29.0 s |
| Test links | 0.07 s | 0.08 s |
| Reported peak RSS | 1,195,740 KiB (historical) | — |

Run A was disk-cold/loaded; Run B benefited from filesystem cache. The **median cold
total is not represented by a single run**. The stable findings are the relative
shares in the warmed run: transaction **80%** of wall time, parse **23%**, refs
**23%**, enumerate **17%**. These overlap because refs are inside transaction.

## Three largest bottlenecks

1. **SQLite write transaction / FTS population.** 103–154 s. Every symbol writes
   both `symbols` and `symbol_fts`; every file writes `files` and `file_fts`.
   180k symbols make FTS tokenization and per-row statement overhead dominant.
2. **AST extraction.** 30–50 s for JS/TS. Extraction is serialized after reads and
   retains every AST-derived symbol/token structure until the transaction ends.
3. **Enumeration and reading on Windows.** 21 s enumerate + 3–60 s read depending
   on cache state. Git enumeration and 16-way file reads are sensitive to host load.

`refs` is a distinct 29–36 s subcost inside the transaction: it builds a set of
all known symbol names and scans every changed file's token map.

## Patched candidate (source, same repository)

The first focused change parses each changed file immediately after reading,
retains only the bounded FTS preview (≤256 KiB) and extracted metadata, and
drops the full source string plus the duplicate `extracted` map.

| Metric | Baseline source run | Patched source run |
| --- | ---: | ---: |
| Total | 115.5 s | 112.3 s |
| Enumerate | 12.6 s | 11.9 s |
| Read (patched includes parse) | 1.4 s + 27.1 s parse | 30.9 s |
| Parse | 27.1 s | 27.2 s |
| Transaction (including refs) | 101.5 s | 69.5 s |
| Refs | 30.4 s | 31.3 s |
| Peak RSS (resource max) | 1,106,572 KiB | 1,029,072 KiB |
| Files/s | 76.2 | 78.4 |
| Symbols/s | 1,559 | 1,604 |

Single-host runs are noisy; the **stable result is a ~7% reduction in peak RSS**
and removal of full source/AST retention. Wall-time change is within run noise
and is not claimed as a speedup.

## Warm incremental

Warm update after one file change is bounded by `read` and `transaction` only;
the build does not re-enumerate unchanged files. This is the operation users hit
most often. It has not been benchmarked over multiple runs in this session.

## Proposed next fixes (not implemented)

1. Replace the in-memory refs map with a bounded temporary SQLite table or a
   second streaming pass; measure memory and wall time.
2. Batch symbol/FTS writes and measure whether multi-row inserts beat prepared
   per-row statements on Bun SQLite.
3. Add a lightweight mode that caps build bytes and parse concurrency explicitly.
4. Add `process.cpuUsage()` and stage RSS to the benchmark artifact.

## Reproduction

```text
# compiled baseline
OCX_HOME=<fresh> ocx index build --json

# source profile (after parser change)
OCX_HOME=<fresh> bun .cache/post-rc/profile-index-memory.ts
```

The host is not an isolated performance lab. Do not compare these numbers to CI
runners without the same fixture, cache state and background load.

## SQLite temp-store experiment

A `PRAGMA temp_store=MEMORY` experiment during full builds was measured against
immediate baseline runs on the same fixture:

| Run | Total | Transaction + refs |
| --- | ---: | ---: |
| Baseline before | 81.2 s | 52.6 s |
| `temp_store=MEMORY` | 101.7 s | 51.1 s |
| Baseline after revert | — | — |

Transaction time was essentially unchanged and total time was worse under load.
The change was reverted; it is not part of the release. This is a negative result,
not a claimed optimization.

## Full-build journal mode

The dominant remaining cost was the WAL write/commit path for a derived full
rebuild. Full builds now switch to `journal_mode=MEMORY` for the transaction and
restore the previous WAL mode afterward. Incremental builds remain WAL.

| Full rebuild | Total | Transaction + refs |
| --- | ---: | ---: |
| WAL baseline | 81.2 s | 52.6 s |
| MEMORY journal | 63.6 s | 35.3 s |

This is a **~22% wall-time improvement** on the same fixture and host, with
symbol/ref counts unchanged (180,211 symbols). The tradeoff is explicit: a crash
during a full derived-index rebuild can leave the index unusable; the source is
untouched and the index must be rebuilt. Incremental user data paths keep WAL.
The unit suite now asserts that WAL is restored after a successful build.
