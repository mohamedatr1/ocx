# Performance Evaluation

Status: **PARTIAL** — synthetic indexing baselines exist; current real-repository end-to-end measurements do not.  
Source: historical benchmarks plus current local build; no new benchmark result is invented here.

## Historical synthetic indexing evidence

| Files | Build p50 | Build p95 | Peak RSS | Incremental p95 |
| ---: | ---: | ---: | ---: | ---: |
| 1,000 | 718 ms | 917 ms | 101.1 MB | 90 ms |
| 10,000 | 6.86 s | 8.33 s | 127.2 MB | 141 ms |
| 50,000 | 33.9 s | 40.0 s | 263.2 MB | 344 ms |

These are one-symbol-per-file synthetic fixtures from the historical `251b3d9a40` era. They are not a claim about real repositories.

## Current build observations

- Windows host binary: ~199 MB with `OCX_BUILD_NO_MINIFY=1` and `OCX_BUILD_NO_BYTECODE=1`. The default minified/bytecode build did not complete on this memory-constrained host.
- The OCX low-memory fallback is a correctness/reproducibility tradeoff: larger artifact, not a performance win.
- Binary `version --json` and `remote doctor --json` start successfully; no startup timing claim is made.

## Missing measurements

- Pinned small, medium, large and mixed-language real repositories.
- End-to-end task time (discovery → planning → edit → test → verification).
- Input/output tokens per completed task and per failed task.
- Retrieval latency, irrelevant-context ratio, stale-result rate.
- Peak RSS/CPU/disk during real tasks.
- Six-target size and startup comparison.

## Optimization policy

Do not optimize until a reproducible measurement identifies the bottleneck. Do not trade correctness, security evidence or reproducibility for benchmark appearance.
