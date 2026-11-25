# Performance baselines

Measurements below are from the build host only (Windows x64, Bun 1.4.4, AMD64). They are not a cross-platform guarantee.

| Scenario | Observation |
| --- | --- |
| Upstream CLI build (`--single`, no web UI) | successful; output ~252 MB |
| OCX package typecheck | 57 files, ~0.15 s after warm start |
| OCX tests (102 tests) | ~2.8 s |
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
