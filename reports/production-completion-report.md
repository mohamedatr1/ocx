# Production completion report

Date: 2026-11-25
Baseline: OCX `0.1.0`, OpenCode `v2.4.1`, upstream commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`
Build commit: `9ea613f`
Source tag: `ocx-v0.1.0` (build commit)
Host: Windows 11 x64, Intel i5-8350U (4 cores / 8 threads, no GPU), Bun `1.4.4`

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

## Voice overhaul — implemented and tested

### Implemented

- DC-offset removal, opt-in capped gain normalisation, clipping/RMS/silence reporting.
- Silent recordings and low-level room noise skip the engine, preventing hallucinated text.
- Pinned Silero VAD `ggml-silero-v6.2.0.bin` with SHA-256 verification.
- VAD is opt-in (`voice.vad: false` by default) for maximum word completeness; when enabled it uses conservative segmentation.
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
- Microphone diagnosis reporting peak, RMS, clipping and silence.
- TUI model picker, microphone diagnosis and retry/discard on transcription failure.
- Voice docs: `docs/voice/ARCHITECTURE.md`, `MODEL_COMPARISON.md`, `BENCHMARK_RESULTS.md`, `USER_GUIDE.md`.

### Tested successfully

| Check | Result |
| --- | --- |
| OCX tests | 112 pass, 0 fail, 33 files, 854 expectations |
| CLI contract/TUI tests | 6 pass |
| Targeted TUI plugin/keymap tests | 5 pass |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| `bun run check` | pass |
| Real-project `ocx verify` | 2/2 checks, 112 tests |
| Long recording | 34 s, 5 segments, WER 0 |
| VAD long sample | 9.2 s vs 10.4 s without, WER 0 |
| Base + project prompt | WER 0.153, CER 0.061, identifiers 0.722 |
| Base + project prompt + fast | WER 0.158, CER 0.071, identifiers 0.722, RTF 0.44 |
| Base + fast, 36.7 s technical sample | 7.4 s, WER 0.062, RTF 0.20 (14.3 s at balanced) |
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
- VAD on noisy real speech: tested on a clean repeated sample; VAD is opt-in because it can drop words on short clean audio.
- Peak memory: benchmark reports observed RSS, not peak RSS.

### Not tested

- Natural-speech Arabic, Algerian and mixed-language corpus with human-verified references.
- Cross-platform microphone capture and VAD.
- Long recordings over several minutes.
- Interrupted model download and disk-full recovery in the new VAD path.
- OS-level sandbox enforcement.
- Native macOS/Linux/ARM execution.
- GitHub Actions.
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
- Verification reports remain JSON/Markdown and do not commit or push.
- Model list/recommend/benchmark and evaluation harness evidence is unchanged and remains valid.
- Auto-fix still lacks a fixable-fixture run.

## Release artifacts

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,339,712 | `ee073abb17e25ad760131b51cd1957db687f010d2151a6c852dc2faf0bfe4f3d` |
| win32-arm64 | 229,552,128 | `f2c2fffa34ba8bbbf3c8cf90ad836d86971eeeabc00467187c9baafae692afa5` |
| darwin-arm64 | 215,196,002 | `20984c6c0d4a885c132649c350ada05cf27cc1709a3dcba20a47c2eac772a92a` |
| darwin-x64 | 215,641,568 | `c7ec214d7959bdb7925eccd311521e2e3a08ecad6aa8ccd2abdd0a3b0368c21e` |
| linux-x64 | 249,137,328 | `8d976c7c2ec0001fa5677ce2417cd3a168d9c0cd97b7e55cba6c848e015bcb1f` |
| linux-arm64 | 243,518,456 | `1c4c813f9b27471cde3b740e46ef1fe5c0778a76ca7c4b0a3394e5ec51eae6db` |

The checksum signature is verified. The installed host binary reports build `9ea613f`.

## Blocked by environment

- WSL: not installed.
- Docker and Podman: not installed.
- GitHub CLI/credentials: not available; no remote configured.
- macOS and ARM native hardware: not available.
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
