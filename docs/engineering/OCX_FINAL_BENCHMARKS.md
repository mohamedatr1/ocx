# OCX Final Benchmarks

Date: 2026-11-30  
Reference host: Windows x64, Bun 1.4.5, 8-core class host.

## Synthetic index budgets

| Files | Build p50 | Build p95 | Peak RSS | Incremental p95 | File query p95 | Symbol query p95 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 718 ms | 917 ms | 101.1 MB | 90 ms | 0.13 ms | 0.17 ms |
| 10,000 | 6.86 s | 8.33 s | 127.2 MB | 141 ms | 0.14 ms | 0.18 ms |
| 50,000 | 33.9 s | 40.0 s | 263.2 MB | 344 ms | 0.14 ms | 0.18 ms |

Command: `bun scripts/index-scale.ts <files> 3`. Budgets pass.

## Phase 0 real-worktree historical measurement

The real 8.8k-file worktree measured earlier was **63.6 s** (transaction/refs
35.3 s, peak ~1.0 GiB). It is not directly comparable to the synthetic fixtures
and is retained as historical evidence, not a current optimization claim.

## Startups and runtime

- OCX CLI startup p50 was 16–19 ms in the synthetic benchmark.
- TUI completion tests are interaction-based, not a latency benchmark.
- Agent/provider time-to-first-output, memory retrieval and context construction
  lack comparative end-to-end benchmarks.

## Limitations

- One host, synthetic file shape (one symbol/file, no refs).
- No current real-repository p50/p95 comparison.
- No CPU/disk usage series.
- No model-outcome quality measurement.
- No before/after optimization claim.

See `OCX_PERFORMANCE_EVIDENCE.md` and `OCX_PROJECT_INTELLIGENCE.md`.
