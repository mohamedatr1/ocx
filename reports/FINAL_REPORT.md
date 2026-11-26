# OCX final session report

Date: 2026-11-26
OCX version: `0.1.0`
Upstream: OpenCode `v2.4.1`, commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`
Host build source: `0ee5720` (prompt-completion feature in `37da2fb`; later tests/docs commits do not affect the binary)
Base release build: `52855ba`
Source tag: `ocx-v0.1.0`
Base CI-green commit: `1ff072a`
Installed next-launch build: `0ee5720` (`install/bin/ocx-next.exe`); active `ocx.exe` remains `52855ba` until restart
Host: Windows 11 x64, Intel i5-8350U (4 cores / 8 threads, no GPU), Bun `1.4.5`, Node `v24.14.1`

## Executive summary

This session took OCX from a development fork to a standalone, signed `0.1.0` engineering release, rebuilt the local voice pipeline around correctness and technical vocabulary, and added a local prompt-completion layer to the TUI composer.

### Prompt-completion update — 2026-11-26

- Word completion, bundled next-word prediction and contextual next-move prompts now appear as muted ghost text in the TUI composer.
- `Tab` and `Right` accept; accepted next words append a trailing space so predictions can be chained.
- Next-move suggestions are derived from the last assistant message and tool activity. Offered actions such as "Would you like me to run the tests?" become `Run the tests` instead of a generic `Yes, please proceed`.
- `/complete` toggles the feature, controls shell-mode completion, clears learned history/casing and reports diagnostics with `/complete status`.
- 200 CLI completion/command tests across 11 files and 3 prompt-completion TUI tests pass; both package typechecks, the repository check and a host `bun run build` pass.
- The final host x64 binary was rebuilt from `0ee5720` and its `version --json` check passes. Cross-target artifacts, checksums, signature, manifest and SBOM were **not** regenerated for this update yet, and the committed build has not run through clean CI.

What is real today:

- The standalone overlay repository builds, packages, signs and installs on Windows x64.
- GitHub Actions `ocx-ci` is green on Linux x64, Windows x64 and macOS Intel: tests, full typecheck, lint, separation checks, host build and smoke test.
- 121 OCX tests, 6 CLI/TUI tests, 5 targeted TUI plugin/keymap tests and both package typechecks pass.
- The repository is pushed to `mohamedatr1/ocx`; `main` and tag `ocx-v0.1.0` exist on GitHub.
- Real-project `ocx verify` passes 2/2 checks with 121 tests.
- Real spoken dictation through the TUI inserts the exact transcript into the composer.
- Long recordings keep all segments; a 34-second sample produced WER 0.
- A 36.7-second technical sample transcribes in 13.9 s with `base` + `balanced` and auto gain (WER 0.037, RTF 0.38).
- Quiet microphones are recovered: speech attenuated to −30 dB was boosted 36.7x (+31.3 dB) and transcribed exactly.
- Noise-only recordings return empty text instead of amplified hallucinations.
- Speech-only masking removes pauses and noise tails; a 30.1-second clip with 23 seconds of noise produced only the spoken sentence.
- Implausible words-per-second output and repeated decoding loops are discarded before insertion.
- Technical English with a project prompt is exact in the tested sentence.
- Technical terms spoken in Arabic, Persian, Urdu, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana or Hangul are rewritten to Latin script, with custom maps for anything else.
- Ambient/room noise no longer becomes inserted hallucinated text.
- Six target artifacts are built and signed with an Ed25519 checksum signature for the base `0.1.0` release build.
- TUI prompt completion: local word, next-word and next-move ghost text; `Tab`/`Right` acceptance; learned session n-grams; `/complete` controls and diagnostics.

What is not real today:

- Windows ARM64, macOS ARM64 and Linux ARM64 have not been natively executed.
- The repository is private and no GitHub release assets have been published yet.
- There is no public signed update channel.
- There is no external human security/license audit.
- There is no OS-level sandbox backend.
- Arabic and Algerian Arabic are not production-grade.
- Byte-for-byte reproducibility is not proven.
- The full monorepo index still did not finish within 30 minutes.
- The prompt-completion host build has not been through clean CI or a signed six-target release build.
- The cross-target artifacts and release checksums/signature still describe build `52855ba`, not the prompt-completion build.

This is a working `0.1.0` engineering release. It is **not** v1.0.0 and not a claim of production readiness.

## What was delivered

### Standalone repository

- Separate overlay repository, not a hand-edited upstream checkout.
- Upstream pinned in `upstream.lock`.
- Eight reviewable patches under `patches/`.
- OCX source under `overlay/`.
- Separation and repository checks in `scripts/verify-separation.ts` and `scripts/verify-repo.ts`.
- Build, package, release verification, installers and uninstallers.
- CI and release workflow definitions.
- Ownership, governance, contribution, security, compatibility and release documentation.

### Product surface

- `ocx` identity, native OpenCode passthrough and the `native` escape hatch.
- Isolated config, data, state, cache and temporary paths.
- `doctor`, `version`, `update`, `upstream`, `voice`, `index`, `memory`, `security`, `verify`, `model`, `eval`, `config` and `native`.
- Local index with FTS, symbols, imports, references, impact and explain.
- Project-scoped memory with export/import, expiry and secret rejection.
- Secret scanning, dependency/OSV inventory, policy profile, audit log, server/sandbox inspection and audit reports.
- Verification gate with changed/staged modes, security integration and JSON/Markdown reports.
- Model recommendations, benchmarks and an evaluation harness.
- TUI slash commands: `/complete`, `/voice`, `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/model`, `/config`, `/upstream`.
- Searchable `/model` list instead of raw command help.
- Builtin prompt-completion plugin with word completion, bundled next-word phrase prediction, session-learned n-grams and contextual next-move prompts.
- `/complete` toggle, shell-mode control, learned-history/casing clearing and `/complete status` diagnostics.

### Prompt completion

- Builtin `ocx.complete` TUI plugin; no upstream composer patch.
- Word completion from bundled spoken-English and curated software-term priors.
- Next-word prediction from bundled prompt phrases without history; learned bigrams/trigrams supplement it.
- Accepted next words add a trailing space for chaining.
- Next-move suggestions after a successful assistant turn, derived locally from the last assistant text and tool activity.
- Offered actions are extracted instead of always answering "Yes, please proceed".
- Ghost text is painted at the cursor in the theme's muted color; placeholder text is cleared when a next-move suggestion is shown.
- Composer discovery is cached, startup history sync is limited to the open session, predictor rebuilds are debounced, and the hot path is warmed at startup.
- `/complete`, `/complete on|off`, `/complete shell on|off`, `/complete clear`, `/complete clear casing`, `/complete status`.
- No model/API call, no clipboard access, and no prompt submission on acceptance.

### Voice intelligence

- Explicit start/stop, microphone selection, arbitrary Whisper language codes and persisted preferences.
- Live 16-bar microphone meter, elapsed time, microphone/language label and clickable **■ Stop**.
- Editable transcript review and explicit insertion; nothing is submitted automatically.
- Retry/discard for failed transcriptions.
- Model picker and experimental Arabic model option.
- Microphone diagnosis with peak/RMS/clipping/silence and optional retained audio.
- WAV preprocessing with DC-offset removal and clipping/silence reporting.
- 80 Hz high-pass filtering to remove rumble and handling noise.
- Speech-aware auto gain: the pinned Silero model confirms speech, then only the speech region is boosted toward a safe peak (up to +32 dB); loud audio is untouched.
- Non-speech masking: audio outside padded VAD speech ranges is zeroed, so pauses and room noise are not amplified or decoded.
- Near-silence fallback and noise rejection: a clip with no detected speech returns an empty transcript instead of amplified noise.
- Anti-hallucination guard: rejects transcripts above 9 words per second of detected speech and repeated 4-word decoding loops. Rejected text is not inserted; `raw` keeps the engine output.
- Quiet-microphone reporting in the review dialog and `voice diagnose`.
- The live recording toast names the actual device and warns for webcam/virtual microphones.
- Auto-detected language is reported back instead of showing `auto`.
- Pinned Silero VAD with SHA-256 verification; speech-presence detection is always available, while long-recording segmentation remains opt-in.
- whisper.cpp JSON output parsing for all long-recording segments.
- Project-index vocabulary prompt, with a bounded repository fallback when no index exists.
- Prompt scope: project terms for English/French, custom terms only for Arabic.
- Custom terminology via `voice.vocabulary`.
- Multi-script technical loanword normalisation: English terms returned in Arabic/Persian/Urdu script, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana or Hangul are rewritten to Latin script before review.
- `voice.transliterations` custom map for any other language or spelling.
- `voice.decode` fast/balanced/accurate profiles; `fast` skips temperature-fallback retries on difficult audio.
- Developer-term normalisation with URL/path/function protection.
- Non-speech tags and parenthesised sound labels removed before review.
- Continuous speech earlier than the 30-second no-speech threshold is no longer truncated.

### Release engineering

- Six cross-target artifacts.
- `SHA256SUMS`, `release-manifest.json`, `sbom.cdx.json`.
- Ed25519 `SHA256SUMS.sig` over the checksum file.
- Project-local release key; private key not committed.
- Signed local HTTPS update manifest accepted with `signatureVerified: true`.
- Windows PowerShell installer/uninstaller verified.
- Unix installer logic exercised under Git Bash only.

## Final measured results

### Voice benchmark

Six-sample synthetic suite: English/French clean and technical, French mixed, Arabic Piper. SAPI/Piper audio is synthetic, not a natural-speech accuracy claim.

| Configuration | WER | CER | Identifier accuracy | Latency | Audio | RTF |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| base, no prompt | 0.336 | 0.175 | 0.444 | 18.3 s | 45.5 s | 0.40 |
| small, no prompt | 0.277 | 0.129 | 0.500 | 61.0 s | 45.5 s | 1.34 |
| base, project prompt | **0.153** | **0.061** | **0.722** | 17.0 s | 45.5 s | 0.37 |
| base, project prompt, fast | **0.158** | **0.071** | **0.722** | 20.0 s | 45.5 s | 0.44 |
| base, project prompt, auto gain (final) | **0.126** | **0.056** | **0.722** | 32.7 s | 45.5 s | 0.72 |
| small, project prompt | **0.103** | **0.046** | **0.833** | 62.1 s | 45.5 s | 1.36 |

`fast` was within run-to-run noise on the six short samples, where model load dominates. On the 36.7-second technical sample it reduced latency from 14.3 s at `balanced` to 7.4 s, with WER `0.062`, CER `0.005` and RTF `0.20`.

The final build improved the six-sample WER to `0.126`. English clean and English technical were exact; French clean scored `0.071`, French technical `0.067`, French mixed `0.071` and Arabic `0.545`. The 36.7-second sample scored WER `0.037`, identifier accuracy `0.9` and 13.9 s (RTF `0.38`). Speech detection, masking and gain add processing time, which is why the six-sample latency is higher than the earlier raw runs.

Per-sample with prompt:

| Sample | Base WER | Base identifiers | Small WER | Small identifiers |
| --- | ---: | ---: | ---: | ---: |
| English clean | 0.000 | 1.000 | 0.000 | 1.000 |
| French clean | 0.071 | 1.000 | 0.000 | 1.000 |
| English technical | 0.000 | 1.000 | 0.000 | 1.000 |
| French technical | 0.067 | 0.667 | 0.000 | 1.000 |
| French mixed | 0.143 | 0.667 | 0.071 | 1.000 |
| Arabic Piper | 0.636 | 0.000 | 0.545 | 0.000 |

### Prompt-completion results

| Check | Result |
| --- | --- |
| CLI completion/command suite | 200 pass, 0 fail, 11 files, 886 expectations |
| TUI prompt-completion tests | 3 pass, 0 fail, 3 files, 7 expectations |
| `packages/cli` typecheck | pass |
| `packages/tui` typecheck | pass |
| `bun run check` | pass across 249 tracked files |
| Final host `bun run build` | pass; artifact size 252,995,584 bytes, SHA-256 `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3` |
| Final host binary version check | OCX `0.1.0`, upstream `2.4.1`, build `0ee5720` |
| Final built-binary PTY smoke | restarted `0ee5720` TUI: `impl` painted muted `ement`; Tab produced `implement!`; right arrow produced `whatever?`; next-word `I want ` → `to` accepted and chained to `I want to run` |
| Suggestion behavior | offered actions extracted; tests for tests/build/edit/question/error paths |
| Next-word chaining | `I want ` → `to`, then `impl` → `implement` in the TUI test |

The hot-path candidate test averaged under 1 ms per query in the local micro-benchmark; the main latency fix was removing a full TUI-tree scan on every character change. One cold-JIT outlier remains in the benchmark; startup warm-up reduces it.

### Word-completeness work

- VAD always on caused real word loss on a clean short sample: base WER `0.300` with VAD versus `0.000` without. VAD is now **off by default**; it remains opt-in with conservative segmentation.
- Aggressive fixed gain turned room noise into hallucinated text such as `[Music]`, `(audience applauding)` and `Thank you for watching!`. The fixed +6 dB boost is now legacy; the default is VAD-gated auto gain, and pure noise returns an empty transcript.
- Quiet-microphone recovery: an English technical sample attenuated by 30 dB (peak −32.8 dBFS) was detected by Silero, boosted 36.7x (+31.3 dB), and transcribed exactly with `base` + `balanced` in 5.2 s. The loud original received 1x gain and was also exact.
- Silero detected the same speech down to −55 dB mean / −39 dB peak, covering very quiet laptop and headset microphones.
- The two retained recordings from earlier sessions (mean −44.3 and −51.2 dB) contained no speech. Silero returned zero segments and OCX returned empty text with gain 0, instead of amplifying noise into a hallucination.
- Low-level room noise is skipped before inference; a two-second ambient recording returns an empty transcript.
- A 30.1-second clip containing 7 seconds of speech and a 23-second noise tail produced only the expected 11-word sentence, exactly. Non-speech masking removed the tail instead of decoding it.
- The final build added an 80 Hz high-pass and speech-only masking; the −30 dB quiet sample remained exact with 36.7x gain and a 0.7 peak.
- Anti-hallucination tests cover implausible words-per-second output and repeated 4-word decoding loops; rejected text is not inserted.
- A 34-second repeated-speech sample produced all five segments with WER 0.
- With VAD enabled it took 9.2 s; without VAD it took 10.4 s.
- A 36.7-second technical sample at `base` + `fast` took 7.4 s (WER 0.062, RTF 0.20) versus 14.3 s at `balanced`.
- A fast 18-second technical sample produced 57/57 words; the noisy version produced 56/56, WER 0.017.
- A French-accented English sample lost technical terms without a prompt. With a prompt containing the project terms, it recovered `src/auth/login.ts`, `validateUser`, `git checkout`, `PostgreSQL` and `TypeScript`; it misheard `file` as `filter` on that accented sample. The non-accented English technical sample with the project prompt was exact:

```text
Open the file src/auth/login.ts and call validateUser before running git checkout.
```

### Arabic

- Base WER `0.636`, small WER `0.545` on the synthetic Piper MSA sample.
- Experimental Apache-2.0 Arabic dialectal fine-tune (`arabic-dialectal`, 574 MB) scored WER `0.727` on the same sample, worse than base.
- The experimental model is offered for evaluation on dialectal speech, not as a measured MSA improvement.
- Human-verified Algerian/Arabic natural speech is still required.

## Tests and verification

| Check | Result |
| --- | --- |
| OCX tests (base suite) | 121 pass, 0 fail, 33 files, 874 expectations |
| CLI contract/TUI tests | 6 pass, 0 fail, 56 expectations |
| CLI prompt-completion/command tests | 200 pass, 0 fail, 11 files, 886 expectations |
| TUI prompt-completion tests | 3 pass, 0 fail, 7 expectations |
| Targeted TUI plugin/keymap tests | 5 pass |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| `bun run check` | pass |
| GitHub Actions `ocx-ci` (base `1ff072a`) | pass on Ubuntu 24.04, Windows 2022 and macOS 15 Intel; committed prompt-completion build `0ee5720` not yet run |
| Real-project `ocx verify` | 2/2 checks pass, 121 tests |
| Fuzz suite | 4 tests, 2,000 deterministic cases, pass |
| TUI spoken dictation | exact transcript inserted into composer |
| Clickable Stop | real SGR mouse click stopped recording and opened dialog |
| Long recording | 34 s, 5 segments, WER 0 |
| Fast/noisy English | WER 0.017, all words present |
| Mixed-script terms | 7 tests; Arabic, Persian, Urdu, Cyrillic, Greek, Devanagari and custom maps; ordinary prose unchanged |
| Quiet-speech auto gain | 3 unit tests; −30 dB sample recovered exactly with +36.7x gain; noise returned empty; loud input gain 1x |
| Non-speech masking | 30.1 s clip with a 23 s noise tail produced only the 11-word sentence |
| Hallucination guard | 2 unit tests; implausible words-per-second and repeated 4-gram loops rejected |
| Device and language reporting | live toast names the actual microphone and warns for webcam/virtual devices; auto-detected language is returned |
| Ambient noise | empty transcript, no insertion |
| Gitleaks `8.21.2` | 0 leaks in `overlay/` and `scripts/` |
| Semgrep `1.187.0` | 0 findings with `p/typescript` |
| Trivy `0.76.2` | 35 findings: 15 high, 17 medium, 3 low, 0 critical, triaged |
| OSV | 59 findings, 0 critical, triaged |
| Signed artifacts | 6 checksums + Ed25519 signature verified |
| Local HTTPS update check | `signatureVerified: true` |
| PowerShell installer/uninstaller | pass |
| Fresh clone build with local upstream mirror | pass |
| Workflow syntax and execution | parsed and executed by GitHub Actions |

### Known failing or environment-sensitive tests

- Upstream CLI suite: 416 pass, 20 skip, 5 fail, 1 error on this host.
- Full TUI suite: 8 environment-sensitive failures.
- These are askpass/service/PTY/path-sensitive, not waived. They require clean-runner resolution or explicit documentation before v1.0.0.

### CI evidence

`ocx-ci` passed on `main` at `1ff072a`:

- `test (ubuntu-24.04)` — pass
- `test (windows-2022)` — pass
- `test (macos-15-intel)` — pass
- `lint, typecheck and separation` — pass
- `security inventory` — pass

CI runs the OCX suite, CLI/TUI contract tests, full monorepo typecheck, lint, separation checks, a host build and a smoke test. The workflow now also runs the prompt-completion CLI and TUI tests; those pass locally, but the committed prompt-completion build has not run on CI. macOS ARM64 is not natively executed; it is cross-built on the Intel runner for release validation.

## Artifacts

### Prompt-completion host rebuild

Built from source commit `0ee5720` with Bun `1.4.5`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,995,584 | `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3` |

The installed launcher copy is `install/bin/ocx-next.exe` with the same hash. The old running TUI must exit once so the launcher can replace `install/bin/ocx.exe`; the current `ocx.exe` still reports build `52855ba`.

### Base `0.1.0` release build

The cross-target table below is the prior `52855ba` build. It does **not** include prompt completion. `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json` and `sbom.cdx.json` still describe this base build and must be regenerated after a six-target prompt-completion build.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,357,120 | `ba5ee983abd8eb39b313cf4fc68de2b8e106f1ce1499a981996a668cb77503d3` |
| win32-arm64 | 229,571,072 | `fc73f6b9efafd900f60696f6859aa18cb4ad18a370b6ecdfc4fb0ee79408c00c` |
| darwin-arm64 | 215,196,002 | `9e742398e400fdf04775ea21e0fc841bd1016e7fa9abcddfb6377a83791383c9` |
| darwin-x64 | 215,657,952 | `ab70ebf74f0137374f860629eeaf243dcd27bc9036f43968887d31482f2148f9` |
| linux-x64 | 249,153,712 | `89bf19083bd1a782d6c1df6e558c8cdc133a7c904b8803e49d1ee7faaa38486a` |
| linux-arm64 | 243,518,456 | `f02e7f1d2a6c538ce68ce7929c19685b8648520bf1afc0096dd4a2e7d5b50775` |

`artifacts/` also contains `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`.

## Remaining work

### Blocked by this host

1. Native ARM execution: Windows ARM64, macOS ARM64 and Linux ARM64 are cross-built only.
2. Release publication: the repository is private and no GitHub release assets are uploaded yet.
3. External human security/license audit.
4. Publicly trusted signing identity and public update channel.
5. OS-level sandbox backend.

### Still open technically

1. Arabic/Algerian natural-speech accuracy and a human-verified corpus.
2. Upstream CLI/TUI environment failures on clean runners.
3. Byte-for-byte reproducibility or a documented non-reproducibility policy.
4. Full monorepo index completion and large-repository performance.
5. `ocx integrate status|install|uninstall` remains deferred.
6. Auto-fix against a fixable fixture, forced TUI retry failure, interrupted download, disk-full and peak-memory tests.
7. Publication: `main` and tag `ocx-v0.1.0` are pushed, but the repository is private and the signed assets are not attached to a GitHub release.
8. Prompt-completion release closure: rebuild all six targets, regenerate checksums/signature/manifest/SBOM, run CI and verify the prompt-completion paths on clean runners. The source is committed in `37da2fb` and the final host rebuild is `0ee5720`.

## How to reproduce the verified path

```text
bun run upstream
bun run apply
bun run --cwd upstream/packages/ocx typecheck
bun test --cwd upstream/packages/ocx
bun run --cwd upstream/packages/cli typecheck
bun test --cwd upstream/packages/cli test/ocx-tui.test.ts test/ocx-contract.test.ts test/ocx-complete-tui.test.ts src/ocx/complete
bun run --cwd upstream/packages/tui typecheck
bun test --cwd upstream/packages/tui test/ocx-complete.test.tsx test/ocx-complete-next.test.tsx test/ocx-complete-next-word.test.tsx
bun run check
bun run build --all --package
```

The same path runs in `.github/workflows/ocx-ci.yml` on Ubuntu, Windows and macOS Intel.

## Honest conclusion

OCX is now a credible `0.1.0` engineering release with green CI on the base commit for Linux x64, Windows x64 and macOS Intel, signed base artifacts and a clear audit trail. The prompt-completion update is locally verified on Windows x64 but is not yet a signed six-target release or clean-CI result. The voice pipeline recovers quiet speech, masks non-speech, rejects implausible transcripts, and keeps every segment of long recordings.

It is not v1.0.0. The remaining gates are native ARM execution, public release assets, a publicly trusted signing/update channel, an external audit, sandbox evidence, human-verified Arabic natural speech, upstream failure closure and reproducibility. No test, scanner or fuzz run proves the absence of defects.
