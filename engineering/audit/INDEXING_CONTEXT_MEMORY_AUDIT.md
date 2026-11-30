> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Indexing, Context and Memory Audit

> **P0 remediation status (2026-11-28):** the P0 findings in this audit were
> addressed in commit `adcbf26e04`; see [`P0_REMEDIATION.md`](P0_REMEDIATION.md).
> The findings below remain the historical audit baseline.

## Indexing

**Verified implementation:**

- Enumeration uses `git ls-files -z -co --exclude-standard` for Git repos and a
  bounded walk otherwise.
- Filters: `.gitignore`/`.ocxignore`, default excludes, sensitive names,
  binary extensions, private OCX/OpenCode roots, file-size cap, total-byte cap.
- Reads are bounded to 16 concurrent file reads; parsing and SQLite writes are
  serialized on the calling thread.
- SQLite schema: `files`, `symbols`, `imports`, `refs`, `call_edges`,
  `test_links`, `index_meta`, FTS5 tables; WAL, foreign keys, busy timeout,
  migrations and pre-migration backup.
- JS/TS calls use Babel; other languages use line/regex heuristics.
- Incremental `changedFiles` includes `ACMRD` and untracked files, so deletion
  refresh is covered by tests.
- `full` rebuilds use `synchronous=OFF` temporarily; incremental remains normal.

**Measured:**

| Fixture | Build | Update | Peak RSS | Source |
| --- | ---: | ---: | ---: | --- |
| 1,000 files | 3,578 ms | 710 ms | 173,376 KiB | acceptance/bench 2026-11-28 |
| 8,783 real files | 444,197 ms | not measured | 1,195,740 KiB | prior loaded-host report |

Cold build phases from the real run (prior report): enumerate 22.0 s, read
194.8 s, parse 54.6 s, transaction 225.0 s, refs 70.4 s, test links 41.5 s.
Phases overlap inside the transaction. The builder retains parsed content in a
single array before writing; there is no worker pool or streaming FTS writer.

**Gaps:** no P50/P95 cold/warm gate; no CPU sampling; no DB/FTS growth budget;
watch is a polling loop (2 s default) and only refreshes Git changed paths;
non-Git watch does one initial build and does not detect changes. Full FTS deletes
use unindexed predicates. Test-link and reference rebuilds are global per build.

**Recommendation:** introduce bounded batch extraction (worker threads or
batched async), stream FTS writes, cap batch/parsed memory, add cancellation
checkpoints per batch, and publish a real-repo cold/warm/update budget.

## Context intelligence

There are two paths:

1. Production: `overlay/packages/core/src/plugin/ocx-context.ts` plus
   `ocx-project-store.ts`; caps 6 files / 8 symbols / 4 memories and injects
   untrusted evidence into the system prompt.
2. Benchmark library: `src/context/pack.ts` and `retrieveContext`; ranks by FTS
   rank, deduplicates and packs under a budget. The synthetic context baseline
   reports 23,224 full-estimate tokens -> 43 packed, target recall 1.0; this
   measures retrieval mechanics, not model task quality.

**Verified:** production symbol query now joins `symbols` for the missing `line`;
WAL mtime is included in the cache key; project root resolution handles
subdirectories. Tests exist in `overlay/packages/core/test/ocx-context.test.ts`.

**Not verified:** exact provider tokenization (estimates only), model-answer
quality, context-expansion behavior, stale cache after every write shape,
memory ranking quality, cross-project leakage under live sessions.

## Memory

**Verified:** project-scoped CRUD, FTS search, categories, confidence,
verification state, expiry, secret rejection, export/import with new IDs and
deduplication, proposal/evaluate/approve/reject, stale-memory detection and
revalidation history. Tests cover isolation and secret rejection.

**Partial:** proposals do not automatically observe agent runs; contradictions
are surfaced by title/content heuristics, not resolved; retrieval is lexical, not
semantic; no human evaluation of memory usefulness.

**Recommendation:** retain schema and review gate; add automatic observation
only after a precision/recall and contamination test; never auto-promote a
proposal to verified policy.

## Measurable quality tests to add

- Fixed external repositories with known symbols/imports/tests; assert precision,
  recall, stale-row absence and query latency.
- Context tasks scored on answer correctness and required-evidence retention,
  not only retrieval recall.
- Memory usefulness/precision at 1/3/7 days, contradiction detection and
  revalidation after file changes.
- Cold/warm/update/watch RSS, CPU, DB size and FTS growth budgets.
