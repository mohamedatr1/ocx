> **Historical record — OCX 0.1.0 evidence (not current 1.0.0 results).** This file records the base 0.1.0 engineering release; current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Final engineering summary — OCX 0.1.0

This is the current standalone summary. The full session record is `reports/session-final-report.md`; the build/artifact evidence is `reports/standalone-validation.md`. Reports marked as development-fork evidence are retained for audit history.

## Identity

| Field | Value |
| --- | --- |
| OCX version | `0.1.0` |
| Upstream | OpenCode `v2.4.1` |
| Upstream commit | `6f0514052a3c859894ad01bb14cc14dda1e44b96` |
| License | MIT (upstream notices retained) |
| Build host | Windows 11 x64, Bun `1.4.5`, Node `v24.14.1` |
| Host build source | `0ee5720` (prompt-completion feature in `37da2fb`; later tests/docs commits do not affect the binary) |
| Base release build | `52855ba` |
| Host artifact | `ocx-windows-x64/bin/ocx.exe` / installed next-launch launcher `install/bin/ocx-next.exe` |
| Host artifact size | `252,995,584` bytes |
| Host artifact SHA-256 | `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3` |
| Release signature | Ed25519 `SHA256SUMS.sig`, verified |
| Public key fingerprint | `c8:7b:14:e0:a0:4e:2d:5b:fa:29:8f:5b:1d:89:ce:9c:0e:8b:2e:74:24:ce:b5:53:de:99:4e:f3:ec:73:5e:3b` |

## What was delivered

- Pinned upstream acquisition and `upstream.lock`.
- `ocx` identity, native passthrough, native escape hatch and the `update` collision policy.
- OCX config/data/state/cache isolation and JSONC configuration.
- Local index with incremental updates, FTS5, symbols, imports, references, dependencies, impact and explain.
- Opt-in project memory with FTS5, categories, provenance, export/import, deletion, expiry and secret rejection.
- Security tooling: secret scanning with redaction/allowlist, dependency inventory and OSV, policy profile, audit log, server/sandbox inspection and audit reports.
- Verification gate with ecosystem detection, argv execution, timeouts, changed/staged modes, security integration and JSON/Markdown evidence.
- Model recommendations from live metadata, local benchmarks and an evaluation harness.
- Local voice pipeline: whisper.cpp engine/model/VAD downloads, WAV preprocessing, platform capture, real English/French transcription, arbitrary Whisper language codes, code-aware suggestions, project vocabulary prompts, custom terminology, multi-script technical loanword normalisation (Arabic/Persian/Urdu, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana, Hangul and custom maps), fast/balanced/accurate decode profiles, developer-term normalisation, optional Piper output and cleanup.
- TUI `/voice` start/stop, microphone/model/language selection, editable transcript insertion, persisted preferences and retry/discard for failed transcriptions.
- Local TUI prompt completion: word and next-word ghost text, context-aware next-move prompts after a completed turn, `Tab`/`Right` acceptance, learned session n-grams, `/complete` controls and `/complete status` diagnostics. No model/API call.
- A live 16-bar microphone waveform, elapsed timer, microphone/language label and clickable `■ Stop` button in the prompt footer while recording.
- `/model` searchable model list; `/ocx` and the `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` slash commands.
- Six cross-target artifacts, checksums, signed release manifest, SBOM, installers/uninstallers, CI/release workflows and documentation.
- A project-local Ed25519 release key. The private key is not committed; see `docs/release-signing.md`.

## What was tested

- 121 OCX tests across 33 files, 874 expectations: pass (base suite).
- 6 CLI tests (contract + TUI command registration): pass.
- 200 CLI prompt-completion/command tests across 11 files, 886 expectations: pass.
- 3 prompt-completion TUI tests across 3 files, 7 expectations: pass.
- `packages/cli` and `packages/tui` typechecks: pass after the prompt-completion changes.
- Host `bun run build` with prompt completion: pass; final built-binary PTY smoke observed muted `impl` → `implement` with Tab, `whate` → `whatever` with Right, and `I want ` → `to` chaining.
- 5 targeted TUI plugin/keymap tests: pass.
- `packages/ocx`, `packages/cli` and `packages/tui` typechecks: pass.
- `bun run check` (`verify:separation` + `verify:repo`): pass.
- Fuzz suite: 4 tests, 2,000 deterministic cases, pass.
- Real-project `ocx verify` on an OCX package copy outside git: 2/2 checks pass, typecheck pass, 121 tests pass.
- TUI spoken dictation: real microphone capture of a six-second sample produced `Hello World. This is a local transcription test for OCX.`, opened the editable dialog and inserted the exact text into the composer without submitting.
- Clickable `■ Stop`: real SGR mouse click stopped recording and opened the transcript dialog.
- Voice benchmark with project prompt: base WER `0.153`, CER `0.061`, identifiers `0.722`; base + fast WER `0.158`, identifiers `0.722`, RTF `0.44`; small WER `0.103`, CER `0.046`, identifiers `0.833`.
- Final build with speech-aware auto gain: base + balanced WER `0.126`, CER `0.056`, identifiers `0.722`, RTF `0.72`; the 36.7 s sample scored WER `0.037`, identifiers `0.9` and 13.9 s.
- Quiet microphone: −30 dB speech boosted 36.7x (+31.3 dB) and transcribed exactly in 5.2 s; noise-only audio returned empty text with gain 0.
- Pause/noise masking: a 30.1 s clip with 23 s of noise returned only the 11-word spoken sentence.
- Hallucination guard: implausible words-per-second and repeated 4-gram loops are rejected, unit-tested, and never inserted.
- Long recording: 34 s sample, all five segments, WER 0; VAD enabled 9.2 s vs 10.4 s without. A 36.7 s technical sample at base + fast took 7.4 s (WER `0.062`, RTF `0.20`) versus 14.3 s at balanced.
- Project-index prompt: exact English technical transcript with `src/auth/login.ts` and `validateUser`.
- Index benchmarks: 71 files/312 ms, 305 files/5,899 ms, 1,050 files/41,333 ms.
- Gitleaks: 0 leaks in `overlay/` and `scripts/`.
- Semgrep `p/typescript`: 0 findings in OCX source.
- Trivy: 35 lockfile findings (15 high, 17 medium, 3 low, 0 critical), all in `undici`/`sharp` non-shipped or development/site-tooling entries.
- OSV: 2,058 packages, 59 findings (25 high, 29 medium, 5 low, 0 critical), triaged in `vulnerability-findings.md`.
- Signed artifacts: six checksums verified and `SHA256SUMS.sig` verified.
- Local HTTPS signed update manifest: `signatureVerified: true`.
- Windows PowerShell installer/uninstaller: pass. Unix installer logic ran under Git Bash only.
- Build and package with cross-target native optional dependencies: pass.
- Fresh clone build with a local upstream mirror: pass.
- GitHub Actions `ocx-ci` on the base `1ff072a` commit: green on Ubuntu 24.04, Windows 2022 and macOS 15 Intel; lint/typecheck/separation and security inventory pass. The committed prompt-completion build (`0ee5720`) has not run through CI.
- `actionlint` on both workflows: pass before the CI concurrency/runner update; GitHub Actions parses and executes the current workflows.

## What was not verified

- Executing win32-arm64, darwin-arm64 or linux-arm64 natively. Linux x64 and macOS Intel now run in CI; Windows x64 runs locally and in CI.
- Publishing a public GitHub release with the signed assets.
- Cross-platform microphone capture, Unix installer execution and updater rollback.
- An OS-level sandbox backend. The sandbox command reports capability but no verified isolation.
- Byte-for-byte reproducible builds. A rebuild of the same source produced a different hash.
- A clean CI run for the committed prompt-completion build (`0ee5720`). The base `1ff072a` CI result does not cover it.
- Rebuilding the six cross-target artifacts after prompt completion, or regenerating `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json` and `sbom.cdx.json`. The checked-in release files still describe the base `52855ba` build.
- Completion of a full OpenCode monorepo index within 30 minutes.
- An external human security/license audit.
- A publicly trusted signing identity and update channel.
- Written acceptance of the remaining OSV findings.

## Known failures and limitations

- Upstream CLI suite on this host: 416 pass, 20 skip, 5 fail, 1 error; failures are environment-sensitive and need clean-runner resolution or explicit documentation.
- Full TUI suite: 8 environment-sensitive failures on this host; targeted plugin/keymap tests pass.
- `ocx integrate status|install|uninstall` is deferred; the standalone architecture does not install into an existing OpenCode `cli.json`.
- Arabic accuracy remains poor with `base`/`small`; a larger model and human-verified dialect corpus are required.
- The repository is pushed to `mohamedatr1/ocx`, but it is private and no GitHub release assets are uploaded yet.

## Artifacts

### Prompt-completion host rebuild

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,995,584 | `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3` |

The installed launcher copy `install/bin/ocx-next.exe` has the same SHA-256. The old running TUI must exit before the launcher replaces `install/bin/ocx.exe`; the current `ocx.exe` still reports build `52855ba`.

### Base `0.1.0` release build

The table below is the prior `52855ba` build and does not include prompt completion. The release checksum, signature, manifest and SBOM still describe this base build.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,357,120 | `ba5ee983abd8eb39b313cf4fc68de2b8e106f1ce1499a981996a668cb77503d3` |
| win32-arm64 | 229,571,072 | `fc73f6b9efafd900f60696f6859aa18cb4ad18a370b6ecdfc4fb0ee79408c00c` |
| darwin-arm64 | 215,196,002 | `9e742398e400fdf04775ea21e0fc841bd1016e7fa9abcddfb6377a83791383c9` |
| darwin-x64 | 215,657,952 | `ab70ebf74f0137374f860629eeaf243dcd27bc9036f43968887d31482f2148f9` |
| linux-x64 | 249,153,712 | `89bf19083bd1a782d6c1df6e558c8cdc133a7c904b8803e49d1ee7faaa38486a` |
| linux-arm64 | 243,518,456 | `f02e7f1d2a6c538ce68ce7929c19685b8648520bf1afc0096dd4a2e7d5b50775` |

## Honest conclusion

This is a working `0.1.0` engineering release with real Windows x64 voice evidence, locally verified prompt completion, signed base artifacts, a signed local update-channel check and reproducible engineering reports. The prompt-completion build still needs a six-target release build, regenerated signatures/checksums and clean CI before publication. The plan's Phase 7 gate is not complete, so this is not v1.0.0 and not a claim of cross-platform production support. No scanner or test run proves the absence of vulnerabilities.
