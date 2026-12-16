> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Performance results

Build host: Windows 11 x64, Bun 1.4.4. These are engineering observations, not a benchmark suite.

| Scenario | Result |
| --- | --- |
| OCX typecheck (71 files) | ~2.5 s warm |
| OCX tests (121 tests, 33 files) | ~5 s |
| Fuzz tests (4 tests, 2,000 cases) | ~0.3 s |
| CLI contract/TUI tests (6) | ~1.1 s warm (50.7 s cold on this host) |
| Index build, 71-file OCX package copy | 312 ms, 1,236 symbols |
| Index build, 305-file `tui/src` copy | 5,899 ms, 8,389 symbols |
| Index build, 1,050-file `app/src` copy | 41,333 ms, 23,280 symbols |
| FTS search/symbol/impact | immediate on the tested indexes |
| Memory CRUD/search | milliseconds |
| Real-project `ocx verify` | typecheck + 121 tests; both checks pass |
| Secret scan, repository | 13,180 files without an allowlist; 8,608 scanned with 4,579 explicitly allowlisted |
| Compiled host binary | 252,357,120 bytes |
| Doctor `--full` | fast; SQLite quick_check |
| Voice engine/model download | ~78 MB tiny, ~148 MB base, ~488 MB small; VAD 885 KB |
| Base voice benchmark (6 samples, prompt) | WER 0.153, CER 0.061, identifiers 0.722, 17.0 s for 45.5 s audio (RTF 0.37) |
| Base + fast voice benchmark (6 samples, prompt) | WER 0.158, CER 0.071, identifiers 0.722, 20.0 s for 45.5 s audio (RTF 0.44) |
| Base + fast, 36.7 s technical sample | 7.4 s, WER 0.062, RTF 0.20 (14.3 s at balanced) |
| Base + auto gain voice benchmark (6 samples, final) | WER 0.126, CER 0.056, identifiers 0.722, 32.7 s for 45.5 s audio (RTF 0.72) |
| Base + auto gain, 36.7 s technical sample (final) | 13.9 s, WER 0.037, identifiers 0.9, RTF 0.38 |
| Quiet speech at −30 dB | 36.7x gain (+31.3 dB), exact transcript, 5.2 s |
| Speech + 23 s noise tail | 8.7 s for 30.1 s audio, only the 11-word sentence |
| Small voice benchmark (6 samples, prompt) | WER 0.103, CER 0.046, identifiers 0.833, 62.1 s for 45.5 s audio (RTF 1.36) |
| Long recording, VAD enabled | 34 s audio, 9.2 s, WER 0 |
| Long recording, VAD off | 34 s audio, 10.4 s, WER 0 |
| Model benchmark (free model) | 5,757 ms for a trivial prompt including agent startup |
| Evaluation `typescript-add` | 114 s (agent loop + test) |
| Update stage (small local artifact) | sub-second; swap scheduled after exit |

## Not measured

- Full OpenCode monorepo index completion. It was started and was still running after more than 30 minutes, consuming CPU, when stopped. The 1,050-file result above is a scaling observation, not a completion benchmark.
- Watch CPU/memory, index database growth, cross-platform startup, OSV latency, long-audio transcription and large dependency graphs.
- Byte-for-byte rebuild time/hash stability. A rebuild produced a different binary hash.

Claims of improvement require before/after measurements on the same fixture.
