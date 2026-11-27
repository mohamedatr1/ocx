# Performance baselines

Measurements below are from the build host only (Windows x64, Bun 1.4.4, AMD64). They are not a cross-platform guarantee.

| Scenario | Observation |
| --- | --- |
| Upstream CLI build (`--single`, no web UI) | successful; output ~252 MB |
| OCX package typecheck | 57 files, ~0.15 s after warm start |
| OCX tests (104 tests) | ~2.8 s |
| CLI contract test | ~1.1 s warm (50.7 s cold on this host) |
| Index build, 3-file TypeScript fixture | ~0.3 s, 3 files, 3 symbols |
| Index build, 71-file OCX package copy | 312 ms, 1,236 symbols |
| Index build, 305-file `tui/src` copy | 5,899 ms, 8,389 symbols |
| Index build, 1,050-file `app/src` copy | 41,333 ms, 23,280 symbols |
| Index incremental update | sub-second for a small fixture |
| FTS search | immediate for a small fixture |
| Memory create/list/search | milliseconds for a small fixture |
| Verify (one Bun test) | ~4.9 s, dominated by `bun test` startup |
| Security secret scan | 9 files in a fixture, immediate; repository scan bounded to 5,000 files |
| Doctor | fast; `--full` adds SQLite `quick_check` |

## Not measured

- Large-repository index build, watch CPU/memory, index DB size growth.
- Voice engine memory/CPU and transcription latency.
- Startup overhead of the 252 MB compiled binary (help/version observed responsive; not benchmarked statistically).
- Large dependency graph OSV latency.
- Cross-platform performance.

## Method

Use `ocx index status` for real counts/duration, `ocx verify --format json` for check durations, and `ocx doctor --json` for environment. Record CPU, disk, OS and Bun version with any claim. Do not claim an improvement without a before/after measurement on the same fixture.

## Reproducible harness (2026-11-27)

`bun run bench --runs=3 --files=1000` creates a temporary TypeScript fixture,
runs the compiled binary, and writes `.cache/ocx-bench.json`.

| Scenario | Result |
| --- | ---: |
| `ocx version --json` | P50 151 ms / P95 160 ms |
| `ocx doctor --json` | P50 270 ms / P95 275 ms |
| `ocx index status --json` | P50 203 ms / P95 210 ms |
| Index build, 1,000 generated files | 1,192 ms before / 1,849 ms after optimization |
| Index update, one changed file | 839 ms before / 992 ms after optimization |
| Index peak sampled RSS | 174,188 KiB before / 170,084 KiB after optimization |
| Four concurrent `version --json` | 588 ms wall, all exit 0 |

The fixture is intentionally small and generated; these numbers are a
regression baseline for this Windows host, not a universal performance claim.
The optimization removes quadratic rename bookkeeping and bounds the remote
catalog cache; the generated fixture has no renames, so the small timing
difference is noise. A rename-heavy and real-repository comparison is still
required before claiming a speedup. Startup RSS and large-repository behavior
also need separate sampling.

## Real pinned-upstream attempt

`ocx index build --json` against the pinned `upstream/` checkout with a temporary
`OCX_HOME` completed in **233.9 s**: 8,775 indexed files, 179,693 symbols. This is
functional but too slow for the mission target; see `reports/real-repo-benchmark.md`.
An earlier run under heavier load exceeded the 600 s harness deadline.


## Prepared-statement attempt

Prepared high-volume SQLite statements were added to the index builder and all
index tests pass. A 1,000-file fixture measured 3,081 ms build / 1,693 ms update
under current host load; this is not presented as an improvement over the
earlier 1,192/839 ms run. The real 8,775-file fixture still needs a comparative
rerun before claiming a speedup.
