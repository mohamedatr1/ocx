> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical 0.1.0 evidence.** This file records the base engineering release. The current release is `1.0.0-rc.1`; see [FINAL_REPORT.md](FINAL_REPORT.md) and [RELEASE_READINESS.md](../RELEASE_READINESS.md).

# Production completion report

Date: 2026-11-26
Baseline: OCX `0.1.0`, OpenCode `v2.4.1`, upstream commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`
Base release build: `52855ba`
Prompt-completion build: `0ee5720` (committed; feature in `37da2fb`; later tests/docs commits do not affect the binary)
Source tag: `ocx-v0.1.0` (base build)
Host: Windows 11 x64, Intel i5-8350U (4 cores / 8 threads, no GPU), Bun `1.4.5`

This report distinguishes **implemented**, **tested successfully**, **partially tested**, **not tested**, **blocked** and **intentionally unsupported**.

## Milestone status

| Milestone | Status | Evidence / blocker |
| --- | --- | --- |
| 0 — Baseline and audit | completed | `docs/audit/INITIAL_AUDIT.md`, `IMPLEMENTATION_INVENTORY.md`, `REGRESSION_BASELINE.md`, `SECURITY_BASELINE.md` |
| 1 — Voice intelligence overhaul | completed with documented limits | preprocessing, VAD, profiles, project prompt, JSON multi-segment output, benchmark, retry; Arabic natural-speech accuracy remains open |
| 2 — Core stability | partial | OCX tests/typechecks pass; upstream CLI has 5 environment failures and 1 error, full TUI has 8 environment failures |
| 3 — Security remediation | partial | no new vulnerable runtime dependency; scanners run; no OS sandbox backend; external audit blocked |
| 4 — Intelligence and memory | partial | index benchmarks recorded; full monorepo index still slow; memory tests pass |
| 5 — Quality and evaluation | completed for the tested host | real-project `ocx verify` 2/2, model/eval evidence recorded |
| 6 — Cross-platform validation | blocked | no WSL, Docker, Podman, macOS or ARM hardware; five artifacts built but not executed |
| 7 — Release infrastructure | partial | signed six artifacts and local signed update check; no public channel or trusted public identity |
| 8 — Independent audit | blocked | no external human security/license auditor available |
| 9 — Release candidate | not ready | mandatory gates remain; no 1.0.0-rc.1 claim |

## Prompt-completion update — implemented and locally tested

### Implemented

- Builtin `ocx.complete` TUI plugin; no upstream composer patch.
- Word completion with bundled spoken-English and software-term priors.
- Next-word prediction from bundled prompt phrases plus learned session bigrams/trigrams; works without history and appends a trailing space for chaining.
- Contextual next-move prompt after a successful assistant turn, derived locally from the last assistant text and tool activity.
- Offered actions are extracted instead of returning a generic `Yes, please proceed`.
- Muted ghost text at the cursor, placeholder clearing for empty-composer suggestions, `Tab`/`Right` acceptance.
- `/complete`, `/complete on|off`, `/complete shell on|off`, `/complete clear`, `/complete clear casing`, `/complete status`.
- Composer discovery cache, open-session-only startup learning, debounced predictor rebuilds and startup warm-up.

### Tested successfully

| Check | Result |
| --- | --- |
| CLI prompt-completion/command tests | 200 pass, 0 fail, 11 files, 886 expectations |
| TUI prompt-completion tests | 3 pass, 0 fail, 7 expectations |
| `packages/cli` typecheck | pass |
| `packages/tui` typecheck | pass |
| `bun run check` | pass across 249 tracked files |
| Host `bun run build` | pass; final win32-x64 252,995,584 bytes, SHA-256 `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3` |
| Host binary version check | final `0ee5720` binary reports OCX `0.1.0`, upstream `2.4.1` |
| Final built-binary PTY smoke | restarted `0ee5720` TUI: `impl` painted muted `ement`; Tab produced `implement!`; right arrow produced `whatever?`; next-word `I want ` → `to` accepted and chained to `I want to run` |
| Next-word chaining | `I want ` → `to`, then `impl` → `implement` in TUI test |
| Next-move behavior | offer extraction, tests/build/edit/question/error paths covered by tests |

### Not verified for this update

- Clean CI on the committed prompt-completion build (`0ee5720`).
- Six-target rebuild and re-signing; current `SHA256SUMS`, signature, manifest and SBOM still describe `52855ba`.
- Cross-platform TUI execution of prompt completion.
- A formal latency benchmark on a real terminal; the tree-walk regression was removed and the hot path was warmed, but only a local micro-benchmark is recorded.

## Voice overhaul — implemented and tested

### Implemented

- DC-offset removal, 80 Hz high-pass, speech-region automatic gain (up to +32 dB), non-speech masking, clipping/RMS/silence reporting.
- Silent and noise-only recordings skip the engine, preventing hallucinated text. Speech-only masking removes pauses and noise tails before decoding.
- Anti-hallucination guard rejects transcripts above 9 words per second of detected speech and repeated 4-word loops; rejected text is not inserted.
- Pinned Silero VAD `ggml-silero-v6.2.0.bin` with SHA-256 verification.
- Speech-presence detection is always available through `whisper-vad-speech-segments`; long-recording segmentation remains opt-in (`voice.vad: false` by default).
- Whisper.cpp JSON output parsing for all long-recording segments.
- Explicit model selection precedence.
- Hardware profiles: lightweight, balanced, high_accuracy, custom.
- Project-index vocabulary prompt, local-only; falls back to a bounded repository scan when no index exists, and is scoped to English/French technical speech.
- Custom terminology via `voice.vocabulary`.
- Multi-script technical loanword normalisation: Arabic/Persian/Urdu, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana and Hangul.
- `voice.transliterations` custom map for any other language or spelling.
- `voice.decode` fast/balanced/accurate profiles; `fast` skips fallback retries on difficult audio.
- Experimental Apache-2.0 Arabic dialectal fine-tune, optional and clearly labelled.
- Developer-term normalisation with URL/path/function protection.
- `ocx voice config`, `profiles`, `vad`, `diagnose`, `benchmark`.
- Microphone diagnosis reporting peak, RMS, clipping, auto gain and silence, with a quiet-input warning.
- Live recording toast names the actual device and warns for webcam/virtual microphones.
- Auto-detected language is returned instead of `auto`.
- TUI model picker, microphone diagnosis and retry/discard on transcription failure.
- Voice docs: `docs/voice/ARCHITECTURE.md`, `MODEL_COMPARISON.md`, `BENCHMARK_RESULTS.md`, `USER_GUIDE.md`.

### Tested successfully

| Check | Result |
| --- | --- |
| OCX tests | 121 pass, 0 fail, 33 files, 874 expectations |
| CLI contract/TUI tests | 6 pass |
| CLI prompt-completion/command tests | 190 pass, 871 expectations |
| TUI prompt-completion tests | 3 pass, 7 expectations |
| Targeted TUI plugin/keymap tests | 5 pass |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| `bun run check` | pass |
| GitHub Actions `ocx-ci` | pass on Ubuntu 24.04, Windows 2022 and macOS 15 Intel |
| Real-project `ocx verify` | 2/2 checks, 121 tests |
| Long recording | 34 s, 5 segments, WER 0 |
| VAD long sample | 9.2 s vs 10.4 s without, WER 0 |
| Base + project prompt | WER 0.153, CER 0.061, identifiers 0.722 |
| Base + project prompt + fast | WER 0.158, CER 0.071, identifiers 0.722, RTF 0.44 |
| Base + fast, 36.7 s technical sample | 7.4 s, WER 0.062, RTF 0.20 (14.3 s at balanced) |
| Base + auto gain, six samples (final) | WER 0.126, CER 0.056, identifiers 0.722, RTF 0.72 |
| Base + auto gain, 36.7 s technical sample (final) | 13.9 s, WER 0.037, identifiers 0.9, RTF 0.38 |
| Quiet speech at −30 dB | 36.7x gain (+31.3 dB), exact transcript, 5.2 s |
| Noise-only recording | empty transcript, gain 0, no hallucination |
| Loud speech | gain 1x, exact transcript |
| Speech + 23 s noise tail | only the 11-word spoken sentence returned, exactly |
| Hallucination guard | 2 unit tests: words-per-second and repeated 4-gram rejection |
| Device/language reporting | actual device named and webcam warning; detected language returned |
| Small + project prompt | WER 0.103, CER 0.046, identifiers 0.833 |
| Project-index prompt | exact English technical transcript with `src/auth/login.ts` and `validateUser` |
| Fallback vocabulary without index | exact English technical transcript |
| Mixed-script terms | 7 tests; Arabic/Persian/Urdu, Cyrillic, Greek, Devanagari and custom maps; ordinary prose unchanged |
| Arabic dialectal model | WER 0.727 vs 0.545 for base on synthetic MSA; experimental, slower |
| TUI spoken dictation | exact transcript inserted into the composer |
| Clickable Stop | real SGR mouse click stopped and opened the dialog |

The small model is about 3.3x slower on this CPU-only host, so balanced (base) remains the default. `fast` decode roughly halves latency on long or difficult audio and is within noise on short clips, which are dominated by model load.

### Partially tested

- Arabic: functional but WER 0.545–0.636 with base/small on a synthetic Piper sample. The experimental Arabic dialectal fine-tune scored WER 0.727 on the same MSA sample. Not production-grade.
- French technical: exact with small + prompt; one path token wrong with base + prompt.
- TUI retry: typechecked and wired, but not exercised through a forced engine failure in this pass.
- Long-recording VAD segmentation is opt-in because it can drop words on short clean audio; speech-presence detection itself is always on and was tested on clean, quiet and noise-only audio.
- The words-per-second/repetition guard is unit-tested and exercised on clean, quiet and noise-only clips; a real looping hallucination was not reproduced with this model and corpus.
- Peak memory: benchmark reports observed RSS, not peak RSS.

### Not tested

- Natural-speech Arabic, Algerian and mixed-language corpus with human-verified references.
- Cross-platform microphone capture and VAD.
- Long recordings over several minutes.
- Interrupted model download and disk-full recovery in the new VAD path.
- OS-level sandbox enforcement.
- Native Windows ARM64, macOS ARM64 and Linux ARM64 execution.
- Public GitHub release publication (signed assets are local; the repo is private).
- External human audit.
- Byte-for-byte reproducibility.

## Security — implemented and tested

- Gitleaks `8.21.2`: 0 leaks in `overlay/` and `scripts/`.
- Semgrep `1.187.0` `p/typescript`: 0 findings in OCX source.
- Trivy `0.76.2`: 35 lockfile findings (15 high, 17 medium, 3 low, 0 critical), all in triaged `undici`/`sharp` entries.
- OSV: 59 findings, 0 critical; accepted risks documented.
- VAD model and speech models are HTTPS-only, host-allowlisted and SHA-256 pinned.
- Project prompts are local-only.
- Failed recordings are retained only for retry/discard/cleanup.
- Signed checksums and a signed local HTTPS update manifest verified.

### Blocked or unsupported

- No OS-level sandbox backend. The product reports capability, not isolation.
- No public update channel or externally audited signing identity.
- No external human security/license audit.
- No written acceptance of the remaining OSV risks yet.

## Code intelligence and memory

- Index benchmarks: 71 files/312 ms, 305 files/5,899 ms, 1,050 files/41,333 ms.
- Full monorepo index did not complete within 30 minutes.
- Memory CRUD/search/export/import/isolation tests pass.
- No new external vector database or remote service was introduced.

## Quality and evaluation

- Real-project `ocx verify` passed on a copy of the OCX package outside git.
- GitHub Actions `ocx-ci` is green on Linux x64, Windows x64 and macOS Intel.
- Verification reports remain JSON/Markdown and do not commit or push.
- Model list/recommend/benchmark and evaluation harness evidence is unchanged and remains valid.
- Auto-fix still lacks a fixable-fixture run.

## Release artifacts

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,357,120 | `ba5ee983abd8eb39b313cf4fc68de2b8e106f1ce1499a981996a668cb77503d3` |
| win32-arm64 | 229,571,072 | `fc73f6b9efafd900f60696f6859aa18cb4ad18a370b6ecdfc4fb0ee79408c00c` |
| darwin-arm64 | 215,196,002 | `9e742398e400fdf04775ea21e0fc841bd1016e7fa9abcddfb6377a83791383c9` |
| darwin-x64 | 215,657,952 | `ab70ebf74f0137374f860629eeaf243dcd27bc9036f43968887d31482f2148f9` |
| linux-x64 | 249,153,712 | `89bf19083bd1a782d6c1df6e558c8cdc133a7c904b8803e49d1ee7faaa38486a` |
| linux-arm64 | 243,518,456 | `f02e7f1d2a6c538ce68ce7929c19685b8648520bf1afc0096dd4a2e7d5b50775` |

The checksum signature is verified. The active installed `ocx.exe` reports build `52855ba`; `install/bin/ocx-next.exe` now reports `0ee5720` and replaces it on the next launcher run after the old TUI exits.

## Blocked by environment

- WSL: not installed.
- Docker and Podman: not installed.
- Native ARM hardware: not available locally.
- Public release publication: the repository is private and release assets are not uploaded.
- External human auditor: not available.

These are genuine external blockers. They are not marked as passing.

## Intentionally unsupported

- GUI, web dashboard and Electron application.
- Mandatory hosted transcription or paid speech service.
- Telemetry.
- Automatic prompt submission.
- OS sandbox claims without enforcement.

## Next gates

1. Run the native OS matrix in CI.
2. Publish a public signed channel with a trusted key.
3. Obtain the external security/license audit.
4. Build a human-verified Arabic/Algerian/mixed corpus and improve the model.
5. Close or document the upstream CLI/TUI environment failures.
6. Prove or explicitly accept non-reproducible builds.
7. Complete long-recording, interrupted-download and retry fault-injection tests.

No claim of production readiness for `1.0.0` is made while these gates remain open.
