# Final engineering summary — OCX 0.1.0

This is the current standalone summary. The full session record is `reports/session-final-report.md`; the build/artifact evidence is `reports/standalone-validation.md`. Reports marked as development-fork evidence are retained for audit history.

## Identity

| Field | Value |
| --- | --- |
| OCX version | `0.1.0` |
| Upstream | OpenCode `v2.4.1` |
| Upstream commit | `6f0514052a3c859894ad01bb14cc14dda1e44b96` |
| License | MIT (upstream notices retained) |
| Build host | Windows 11 x64, Bun `1.4.4`, Node `v24.14.1` |
| Build commit | `17aef38` |
| Host artifact | `ocx-windows-x64/bin/ocx.exe` |
| Host artifact size | `252,199,424` bytes |
| Host artifact SHA-256 | `5fbaab81de525b5c727e91910a9a9d0adb91234b6d8af269c8cd67756a9f423a` |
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
- Local voice pipeline: whisper.cpp engine/model/VAD downloads, WAV preprocessing, platform capture, real English/French transcription, arbitrary Whisper language codes, code-aware suggestions, project vocabulary prompts, developer-term normalisation, optional Piper output and cleanup.
- TUI `/voice` start/stop, microphone/model/language selection, editable transcript insertion, persisted preferences and retry/discard for failed transcriptions.
- A live 16-bar microphone waveform, elapsed timer, microphone/language label and clickable `■ Stop` button in the prompt footer while recording.
- `/model` searchable model list; `/ocx` and the `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` slash commands.
- Six cross-target artifacts, checksums, signed release manifest, SBOM, installers/uninstallers, CI/release workflows and documentation.
- A project-local Ed25519 release key. The private key is not committed; see `docs/release-signing.md`.

## What was tested

- 102 OCX tests across 32 files: pass.
- 6 CLI tests (contract + TUI command registration): pass.
- 5 targeted TUI plugin/keymap tests: pass.
- `packages/ocx` and `packages/cli` typechecks: pass.
- `bun run check` (`verify:separation` + `verify:repo`): pass.
- Fuzz suite: 4 tests, 2,000 deterministic cases, pass.
- Real-project `ocx verify` on an OCX package copy outside git: 2/2 checks pass, typecheck pass, 102 tests pass.
- TUI spoken dictation: real microphone capture of a six-second sample produced `Hello World. This is a local transcription test for OCX.`, opened the editable dialog and inserted the exact text into the composer without submitting.
- Clickable `■ Stop`: real SGR mouse click stopped recording and opened the transcript dialog.
- Voice benchmark with project prompt: base WER `0.129`, CER `0.077`, identifiers `0.722`; small WER `0.103`, CER `0.042`, identifiers `0.833`.
- Long recording: 34 s sample, all five segments, WER 0; VAD auto 9.2 s vs 10.4 s without.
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
- `actionlint` on both workflows: pass.

## What was not verified

- Executing the five non-host artifacts on win32-arm64, darwin-arm64, darwin-x64, linux-x64 or linux-arm64.
- Running GitHub Actions on GitHub.
- Cross-platform microphone capture, Unix installer execution and updater rollback.
- An OS-level sandbox backend. The sandbox command reports capability but no verified isolation.
- Byte-for-byte reproducible builds. A rebuild of the same source produced a different hash.
- Completion of a full OpenCode monorepo index within 30 minutes.
- An external human security/license audit.
- A publicly trusted signing identity and update channel.
- Written acceptance of the remaining OSV findings.

## Known failures and limitations

- Upstream CLI suite on this host: 416 pass, 20 skip, 5 fail, 1 error; failures are environment-sensitive and need clean-runner resolution or explicit documentation.
- Full TUI suite: 8 environment-sensitive failures on this host; targeted plugin/keymap tests pass.
- `ocx integrate status|install|uninstall` is deferred; the standalone architecture does not install into an existing OpenCode `cli.json`.
- Arabic accuracy remains poor with `base`/`small`; a larger model and human-verified dialect corpus are required.
- No GitHub remote is configured and nothing has been pushed or released.

## Artifacts

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,199,424 | `5fbaab81de525b5c727e91910a9a9d0adb91234b6d8af269c8cd67756a9f423a` |
| win32-arm64 | 229,405,184 | `0fe008dbda66b875a1513d5e7fbb19ce4ac7ba004c6f4aafd2a1300db1bcba80` |
| darwin-arm64 | 215,047,394 | `790fca088f96c74af4675a8e5e7d802e7459675c3edd2b372bda3c9e7a6a54d8` |
| darwin-x64 | 215,494,112 | `e68164d3c883edefc91126cc5136a302b92c69af4a7a87b2ee512933c40837a3` |
| linux-x64 | 248,989,872 | `4f94bb138bd1d32ce0e23825cdc7998e7ede79d8684d71cb2f96b57183c9d077` |
| linux-arm64 | 243,321,848 | `b2da4df35e9d014684b9cb03662023e51e235b3bc94cdcbc1bd10050ff2379d9` |

## Honest conclusion

This is a working `0.1.0` engineering release with real Windows x64 voice evidence, signed artifacts, a signed local update-channel check and reproducible engineering reports. The plan's Phase 7 gate is not complete, so this is not v1.0.0 and not a claim of cross-platform production support. No scanner or test run proves the absence of vulnerabilities.
