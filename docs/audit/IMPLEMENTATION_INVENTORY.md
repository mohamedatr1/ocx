# Implementation inventory

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Status vocabulary: **verified**, **partial**, **not implemented**, **blocked**.

| Feature | Existing implementation | Baseline status | Defects found | Action taken | Current status |
| --- | --- | --- | --- | --- | --- |
| Voice capture | `voice/capture.ts`; ffmpeg/arecord/parecord; 16 kHz mono | verified on Windows x64 | no cancellation test for every error path; retry missing | added TUI retry/discard; kept recording on failure | verified, retry path added |
| Voice preprocessing | built-in WAV parser/resampler | partial | no DC removal, gain normalisation, clipping or silence report | added `preprocess` and `stats`; silent audio skips the engine | verified by unit tests and transcription stats |
| VAD | none | not implemented | no Silero model, no threshold policy, no latency guard | pinned `ggml-silero-v6.2.0`, SHA-256 download, `voice vad`, auto use at 30 s+ | verified on long sample; short latency preserved |
| Long recordings | `-otxt -nt` | broken | only the first segment was written | switched to `-oj` JSON and parse all segments; removed `-nt` | verified: 34 s sample, all five segments, WER 0 |
| Model selection | `resolveModel` with configured path | partial | explicit `--model` could be ignored | explicit id now wins; missing id does not silently fall back | verified by unit test and benchmark |
| Hardware profiles | none | not implemented | no memory/CPU guidance | `lightweight`, `balanced`, `high_accuracy`, `custom`; `voice profiles` | verified by unit tests and CLI |
| Model lifecycle | `VOICE_MODELS` with SHA-256 download | verified | VAD was outside the lifecycle | shared verified downloader; VAD pinned; `voice vad` | verified |
| Project vocabulary | `codeaware.ts` near-match suggestions | partial | no project prompt; identifiers lost | index-derived local prompt passed to whisper.cpp | verified end-to-end: exact English technical sentence |
| Developer normalisation | `codeaware.applySuggestions` manual | partial | common split terms not normalised | deterministic `developer.ts`; protected paths/URLs/functions | verified by unit tests |
| TUI review | editable transcript dialog | verified | failed transcription deleted audio | retry/discard, recording kept on error | implemented; typecheck/tests pass |
| Benchmark | none | not implemented | no WER/CER/identifier/latency evidence | `voice benchmark` with JSON report | verified; scores recorded in `docs/voice/BENCHMARK_RESULTS.md` |
| Code-aware suggestions | index symbol query + Levenshtein | verified | suggestions are not applied automatically | unchanged; review remains explicit | verified |
| Index | SQLite + FTS + symbols/imports/refs | verified | full monorepo completion still slow | measured 71/305/1,050-file copies; no unsafe rewrite | partial for very large repos |
| Memory | SQLite FTS, project-scoped, export/import | verified | crash/corruption tests could be broader | no code change | verified for current tests |
| Secret scanning | redaction, allowlist, audit | verified | no new defects found | no code change | verified |
| Dependency/OSV | lockfile inventory, optional OSV | verified | 59 findings, triage documented | no new dependency added for voice | verified; accepted risks remain |
| Policy profile | additive install/remove with backup | verified | no new defects found | no code change | verified |
| Audit log | rotating local log | verified | no new defects found | no code change | verified |
| Sandbox | capability reporting only | partial | no OS-level isolation backend | no claim added | blocked by host/platform |
| Verification gate | ecosystem detection, argv execution, JSON report | verified | fixture-only evidence earlier | real-project copy verified 2/2 checks | verified on real project |
| Model router | metadata recommendations, benchmark | verified | no new defects found | no code change | verified |
| Evaluation lab | deterministic tasks, temporary workspaces | verified | not OS-isolated | no code change | verified with documented limitation |
| Upstream compatibility | contract tests, native escape hatch | verified | upstream suite has environment failures | no code change | partial; clean-runner gate remains |
| Update | strict HTTPS manifest, signature, staging, rollback | verified in development fork | standalone has no public channel | signed local HTTPS check verified | partial; public channel blocked |
| Installer | PowerShell and shell scripts | partial | only Windows executed | no code change | partial; native Unix/macOS execution blocked |
| Packaging | six targets, checksums, SBOM, signature | verified | no new defects found | signed artifacts retained | verified |
| CI | workflow definitions | not run | no GitHub remote/credentials | `actionlint` only | blocked |
| Documentation | broad docs set | verified | voice docs did not cover VAD/prompt/benchmark | added `docs/voice/*` and audit docs | updated |
| Prompt completion | none in the upstream composer | not implemented | no inline word/next-word ghost text or next-move suggestion | builtin `ocx.complete` plugin, local predictors, phrase priors, `/complete` controls | included in the signed `1.0.0-rc.1` release; CI green on six native runners |

## Files added in the prompt-completion update

- `overlay/packages/cli/src/ocx/complete/plugin.tsx`
- `overlay/packages/cli/src/ocx/complete/ghost.ts`
- `overlay/packages/cli/src/ocx/complete/predictor.ts`
- `overlay/packages/cli/src/ocx/complete/prose.ts`
- `overlay/packages/cli/src/ocx/complete/phrases.ts`
- `overlay/packages/cli/src/ocx/complete/developer.ts`
- `overlay/packages/cli/src/ocx/complete/words.ts`
- `overlay/packages/cli/src/ocx/complete/suggest.ts`
- `overlay/packages/cli/src/ocx/complete/options.ts`
- `overlay/packages/cli/src/ocx/complete/keymap.ts`
- `overlay/packages/cli/src/ocx/complete/shell.ts`
- `overlay/packages/cli/src/ocx/complete/LICENSE` and `LICENSE-WORDS`
- Corresponding `*.test.ts` files and TUI tests
- `/complete` slash command and diagnostics in `overlay/packages/cli/src/ocx/complete/plugin.tsx`

## Files added in the voice overhaul

- `overlay/packages/ocx/src/voice/download.ts`
- `overlay/packages/ocx/src/voice/vad.ts`
- `overlay/packages/ocx/src/voice/profiles.ts`
- `overlay/packages/ocx/src/voice/developer.ts`
- `overlay/packages/ocx/src/voice/benchmark.ts`
- `overlay/packages/ocx/src/voice/vocabulary.ts`
- Corresponding `*.test.ts` files
- `docs/voice/ARCHITECTURE.md`
- `docs/voice/MODEL_COMPARISON.md`
- `docs/voice/BENCHMARK_RESULTS.md`
- `docs/voice/USER_GUIDE.md`
- `docs/audit/*`

## Files changed

- `overlay/packages/ocx/src/voice/wav.ts` — preprocessing and stats.
- `overlay/packages/ocx/src/voice/whisper.ts` — JSON output parsing, VAD/prompt options, explicit model precedence, developer normalisation.
- `overlay/packages/ocx/src/voice/models.ts` — shared verified downloader.
- `overlay/packages/ocx/src/config.ts` — profile, VAD threshold, developer vocabulary.
- `overlay/packages/cli/src/commands/ocx.ts` — setup/profile/vad/benchmark commands.
- `overlay/packages/cli/src/commands/handlers/ocx/voice.ts` — new handlers, VAD/prompt wiring.
- `overlay/packages/cli/src/ocx/tui.tsx` — model picker, retry/discard, VAD/prompt wiring.
- `patches/0005-cli-handlers-and-version.patch` — new handler registrations.

## Current verification

- OCX services and voice tests pass in CI; 77 focused voice tests pass locally.
- CLI/TUI contract and prompt-completion tests pass in CI on six native runners.
- 200 CLI prompt-completion/command tests across 11 files: pass.
- 3 prompt-completion TUI tests: pass in CI.
- `packages/ocx`, `packages/cli` and `packages/tui` typechecks: pass.
- `bun run check`: pass across 258 tracked files.
- `1.0.0-rc.1` host build: pass; win32-x64 SHA-256 `e75b3a92bd3cc7b78d8d21b57b251f4cd2384d6653c02ab60d1c6769e9a2310f`.
- `1.0.0-rc.1` six-target artifacts: built, signed and published; checksum signature and manifest verified.
- `voice benchmark` base + prompt: WER `0.153`, CER `0.061`, identifiers `0.722`.
- `voice benchmark` small + prompt: WER `0.103`, CER `0.046`, identifiers `0.833`, about 3.3x slower.
- Long sample with VAD: WER 0, all five segments, 9.2 s for 34 s audio.
- Project-index prompt end-to-end: exact English technical sentence.

## Remaining defects

- Arabic accuracy remains poor with `base`/`small`; a larger or dialect-specific model and natural-speech corpus are required.
- French technical accuracy with `base` is improved but not exact; `small` is exact on the tested sentence.
- No natural-speech Arabic/Algerian/mixed corpus with human-verified references.
- No native macOS/Linux/ARM execution.
- No OS-level sandbox.
- No public update channel or externally trusted signing identity.
- Upstream CLI/TUI environment failures remain.
- Byte-for-byte reproducibility is not proven.
