> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Performance results

Build host: Windows x64, Bun 1.4.4. These are engineering observations, not a benchmark suite.

| Scenario | Result |
| --- | --- |
| OCX typecheck (67 files) | ~0.1–2 s warm |
| OCX tests (77) | ~3.2–3.9 s |
| CLI contract tests (4) | ~1.5 s |
| Index build, 3-file TS fixture | ~0.3 s |
| Index incremental update | sub-second |
| FTS search/symbol/impact | immediate |
| Memory CRUD/search | milliseconds |
| Verify, one `bun test` | ~4.9 s (dominated by Bun startup) |
| Secret scan, repository | 13,180 files scanned without an allowlist; 8,608 scanned with 4,579 explicitly allowlisted |
| Compiled binary size | 252,143,104 bytes |
| doctor --full | fast; SQLite quick_check |

| Voice engine/model download, EN/FR/AR transcription, mic capture, Piper | ~5–15 s per short clip on CPU; model setup 77–148 MB download; base transcription ~3–5 s for 6–8 s audio |
| Model benchmark (free model) | 5,757 ms for a trivial prompt including agent startup |
| Evaluation `typescript-add` | 114 s (agent loop + test) |
| Update stage (5 KB local artifact) | sub-second; swap scheduled after exit |

## Not measured

Large repository indexing, watch CPU/memory, index DB growth, voice engine memory, cross-platform startup, OSV latency, large dependency graphs, long-audio transcription. Claims of improvement require before/after measurements on the same fixture.

A full index build of this repository (about 13k tracked files) was started on the build host and was still running after more than 30 minutes, consuming CPU, when it was stopped. No completion time is claimed; the 3-file fixture result above is the only measured index build. This is a known performance limitation, not a passing benchmark.
