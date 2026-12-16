> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Memory analysis — real upstream index

Date: 2026-11-28  
Fixture: `upstream/`, 8,803 files, 180,109 symbols  
Host: Windows x64, 8 GB RAM

## Finding

The full-index build retains too much per-file state:

- every changed file's source string;
- every AST extraction (`symbols`, `imports`, `calls`, `tokens`);
- a second `extracted` map keyed by path;
- the parsed array itself until the SQLite transaction completes;
- plus SQLite/FTS page cache and statement state.

The source strings and AST maps are alive at the same time as the transaction.
This explains the historical ~1.14 GiB peak and makes the index sensitive to
concurrent host load.

## Focused fix

`overlay/packages/ocx/src/index/builder.ts` now:

1. Parses each changed file immediately after reading it.
2. Retains only extracted metadata plus a bounded FTS preview (≤262,144 chars).
3. Drops the full source string before the transaction.
4. Removes the duplicate `extracted` map; refs read `item.extraction`.

This preserves indexing semantics and FTS content behavior while reducing
lifetime overlap.

## Measurement

Same source code path, same fixture, fresh index, in-process `process.resourceUsage().maxRSS`:

| State | Peak RSS |
| --- | ---: |
| Baseline | 1,106,572 KiB (1.08 GiB) |
| Patched | 1,029,072 KiB (1.00 GiB) |
| Reduction | 77,500 KiB (~7%) |

Historical external baseline was 1,195,740 KiB; using the same-run baseline is
the defensible comparison. The 100 ms sampled RSS was unreliable because GC and
sampling missed the peak; `maxRSS` is the primary figure.

## What still consumes memory

- AST extraction structures for all changed files until the transaction ends.
- The `tokens` map used for refs.
- SQLite/FTS page cache and the open write transaction.
- The 8,803-entry `parsed` array and per-file objects.

## Recommended next steps

1. Stream refs through a bounded temporary table or a second pass and release
   token maps before the transaction.
2. Introduce an explicit `index.memoryMode`/batch size only if measurements show
   a meaningful reduction; do not promise a sandbox or hard memory cap.
3. Measure peak RSS with a reproducible sampler in CI; current local sampling is
   noisy.

No hard memory ceiling or lightweight production mode is claimed.
