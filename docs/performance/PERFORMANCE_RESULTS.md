# OCX Performance Results — Phase 0

- Status: **observations only**; no optimized variant is claimed
- Baseline details: [`PERFORMANCE_BASELINE.md`](PERFORMANCE_BASELINE.md)
- Date: 2026-11-27; host build `86825981af`

## 1. Synthetic 1,000-file run

Command: `bun run bench --runs=3 --files=1000 --unsupported=200`

```text
startup.version       P50 280 ms, P95 379 ms
startup.doctor        P50 457 ms, P95 505 ms
startup.index-status  P50 463 ms, P95 632 ms
index.build           5,465 ms
index.update          2,743 ms
index.peakRss         210,220 KiB
concurrency.4 commands 1,720 ms wall
```

The run was made while the host TUI/remote/audit workload was active. The
benchmark writes to the default OCX index DB; cleanup does not run
non-interactively. This is a benchmark defect, not a product measurement.

## 2. Real pinned-upstream cold build

Command executed with a fresh temporary `OCX_HOME`:

```text
cd upstream
ocx index build --json
```

Observed:

```json
{
  "files": 8778,
  "indexed": 8778,
  "skipped": 1,
  "symbols": 179773,
  "durationMs": 339150,
  "git": true,
  "truncated": false
}
```

Process sampling: **340,437 ms wall**, **1,202,744 KiB peak RSS**.

This replaces the older 233.9 s note as the current loaded-host observation. The
code and environment differ (Babel call extraction, host workload), so it is not
a direct regression proof; it is the current baseline.

## 3. Overlay repository cold build

`ocx index build --json` in the OCX overlay root:

```text
files 180, indexed 180, symbols 4048, durationMs 4993
peak RSS 273,328 KiB
```

The overlay root is much smaller than upstream; this is not a large-repo
success result.

## 4. Context runs

`bun run context:bench`:

```text
fixtureFiles 200
fullContextTokens 23224
packedTokens 43
tokenReduction 0.998
targetRecall 1.0
```

`reports/context-quality-baseline.md`: 10 tasks, 454 full tokens, 80-token
budget, 9/10 required files retained.

Both are synthetic retrieval/context runs. They do not measure the production
core hook, model-answer quality, provider tokenization, cache hit rate or
latency under a real session.

## 5. Evidence validity

- No cold/warm distinction for the real build, no CPU samples, no DB size or FTS
  growth, no phase-level breakdown.
- No isolated-host run; the TUI/server/audit workload was present.
- No update/watch after the real build.
- Synthetic fixture is rename-free and tiny relative to the upstream checkout.
- Acceptance contains no performance threshold; a slow build still passes.

## 6. Next measurements required

1. Isolated host: cold/warm build, one-file update, watch update, deletion.
2. 1k/5k/10k TypeScript + Python + multi-language + large-file fixtures.
3. Peak/idle RSS, CPU time, DB/FTS size, query latency P50/P95.
4. Production context path with provider tokenizer/actual usage.
5. TUI input latency and background-index responsiveness.

The Phase 3 exit gate will compare the same protocol before/after, not a different
fixture or a different host state.


## Phase 3 instrumentation run (host `aaadddd0e3`)

1,000-file synthetic fixture:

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

See `docs/OCX_PHASE3_REPORT.md`. These are instrumentation observations, not a
speedup. Phases overlap inside the transaction.


## Phase 3 incremental update result (host `f5baee1b16`)

The benchmark fixture now commits its generated files, so update measures a
real one-file delta instead of all untracked files.

| Phase | Before | After |
| --- | ---: | ---: |
| Enumerate | 1,048 ms | 222 ms |
| Read | 90 ms | 1 ms |
| Parse | 7 ms | 6 ms |
| Transaction | 19 ms | 29 ms |
| Wall | 1,907 ms | 1,919 ms |

Phase work is substantially lower; wall time is dominated by process startup.
The cold build on this loaded run was 5,646 ms; no cold speedup is claimed.


## Real upstream cold build (host `f5baee1b16`)

8,783 files / 179,830 symbols, fresh temporary `OCX_HOME`, loaded host:

| Metric | Value |
| --- | ---: |
| Wall | 444,197 ms |
| Internal | 441,885 ms |
| Peak RSS | 1,195,740 KiB |
| Enumerate | 22,026 ms |
| Read | 194,828 ms |
| Parse | 54,580 ms |
| Transaction | 225,024 ms |
| Refs | 70,376 ms |
| Test links | 41,494 ms |

Compared with the earlier 339 s / 1.2 GiB run, this confirms high variance under
host load and that no cold-build speedup claim is justified yet.


## Full-build durability optimization (1,000 files)

`PRAGMA synchronous=OFF` during derived full builds; restored afterward.

| Run | Build | Update | Transaction | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1,523 ms | 560 ms | 382 ms | 181,864 KiB |
| 2 | 1,518 ms | 556 ms | 393 ms | 183,604 KiB |
| 3 | 1,527 ms | 569 ms | 403 ms | 179,464 KiB |

No real-repo claim yet; loaded-host comparisons vary.
