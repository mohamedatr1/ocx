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
| Build commit | `557df4a` |
| Host artifact | `ocx-windows-x64/bin/ocx.exe` |
| Host artifact size | `252,311,040` bytes |
| Host artifact SHA-256 | `c42c39f40255ad5a3867d5b59de679dfa1142539de6972410f74f5a104712e36` |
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
- Local voice pipeline: whisper.cpp engine/model/VAD downloads, WAV preprocessing, platform capture, real English/French transcription, arbitrary Whisper language codes, code-aware suggestions, project vocabulary prompts, custom terminology, mixed Arabic/English loanword normalisation, developer-term normalisation, optional Piper output and cleanup.
- TUI `/voice` start/stop, microphone/model/language selection, editable transcript insertion, persisted preferences and retry/discard for failed transcriptions.
- A live 16-bar microphone waveform, elapsed timer, microphone/language label and clickable `■ Stop` button in the prompt footer while recording.
- `/model` searchable model list; `/ocx` and the `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` slash commands.
- Six cross-target artifacts, checksums, signed release manifest, SBOM, installers/uninstallers, CI/release workflows and documentation.
- A project-local Ed25519 release key. The private key is not committed; see `docs/release-signing.md`.

## What was tested

- 109 OCX tests across 33 files: pass.
- 6 CLI tests (contract + TUI command registration): pass.
- 5 targeted TUI plugin/keymap tests: pass.
- `packages/ocx` and `packages/cli` typechecks: pass.
- `bun run check` (`verify:separation` + `verify:repo`): pass.
- Fuzz suite: 4 tests, 2,000 deterministic cases, pass.
- Real-project `ocx verify` on an OCX package copy outside git: 2/2 checks pass, typecheck pass, 109 tests pass.
- TUI spoken dictation: real microphone capture of a six-second sample produced `Hello World. This is a local transcription test for OCX.`, opened the editable dialog and inserted the exact text into the composer without submitting.
- Clickable `■ Stop`: real SGR mouse click stopped recording and opened the transcript dialog.
- Voice benchmark with project prompt: base WER `0.153`, CER `0.061`, identifiers `0.722`; small WER `0.103`, CER `0.046`, identifiers `0.833`.
- Long recording: 34 s sample, all five segments, WER 0; VAD enabled 9.2 s vs 10.4 s without.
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
| win32-x64 | 252,311,040 | `c42c39f40255ad5a3867d5b59de679dfa1142539de6972410f74f5a104712e36` |
| win32-arm64 | 229,522,944 | `ff9763c5ea740dd1382095f0d96b8c025da3169493fee57126de249d7028eb1f` |
| darwin-arm64 | 215,162,978 | `b91dd125714edbb60c2cb7127e77e7567d56ea0b0147f13f3e923bc382e9b237` |
| darwin-x64 | 215,608,800 | `ce2f050d35480ae8cbcec65722172974a269257647f669ab5fc2665a8d23327d` |
| linux-x64 | 249,104,560 | `eb0b64bae402ef5ea758c4d133771a1ce6bd434f8e3d755e1ec178369ab4ab6a` |
| linux-arm64 | 243,452,920 | `eb1ef960bae45b6edfeec3c1a01b8de7fa4905bdbba4c892d5ccafd9c366ea39` |

## Honest conclusion

This is a working `0.1.0` engineering release with real Windows x64 voice evidence, signed artifacts, a signed local update-channel check and reproducible engineering reports. The plan's Phase 7 gate is not complete, so this is not v1.0.0 and not a claim of cross-platform production support. No scanner or test run proves the absence of vulnerabilities.
