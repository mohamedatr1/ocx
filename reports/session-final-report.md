> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical 0.1.0 evidence.** This file records the base engineering release. The current release is `1.0.0-rc.1`; see [FINAL_REPORT.md](FINAL_REPORT.md) and [RELEASE_READINESS.md](../RELEASE_READINESS.md).

# Session final report — OCX 0.1.0 engineering release

Date: 2026-11-25

> Historical record for build `557df4a`. Current release evidence is in `FINAL_REPORT.md` and `standalone-validation.md` for build `52855ba`.

This report covers the full OCX session: the standalone overlay repository, the TUI voice work, the live recording meter and stop button, the release-hardening checks that could be run on this host, and the items that remain externally blocked.

## Release identity

| Field | Value |
| --- | --- |
| Product | OCX (OpenCode eXtended) |
| OCX version | `0.1.0` |
| Upstream | OpenCode `v2.4.1` |
| Upstream commit | `6f0514052a3c859894ad01bb14cc14dda1e44b96` |
| Build commit | `557df4a` |
| Source repository | Standalone overlay checkout (local) |
| Source tag | `ocx-v0.1.0` |
| License | MIT |
| Build host | Windows 11 x64 |
| Runtime | Bun `1.4.4`, Node `v24.14.1` |
| Installed binary | `install/bin/ocx.exe` |
| Public release key | `docs/release-signing-key.pub` |
| Key fingerprint (SHA-256 SPKI) | `c8:7b:14:e0:a0:4e:2d:5b:fa:29:8f:5b:1d:89:ce:9c:0e:8b:2e:74:24:ce:b5:53:de:99:4e:f3:ec:73:5e:3b` |

The build metadata inside the binary is `557df4a`. Later source commits are tests, documentation and release evidence only; the signed binaries were not rebuilt after those commits.

## What was delivered

### Standalone repository

- A separate standalone overlay repository, not a hand-edited copy of upstream.
- Upstream pinned in `upstream.lock` to the immutable `v2.4.1` commit.
- OCX implementation under `overlay/`; eight enforced upstream patches under `patches/`.
- Ownership, governance, contribution, security, compatibility and releasing documentation.
- CI and release workflow definitions, validation scripts and a separation check.
- Six cross-target artifacts, checksums, release manifest, SBOM, installer/uninstaller scripts and a local install tree.
- No telemetry, no mandatory account and no configured GitHub remote.

### OCX capabilities

- `ocx` identity with native OpenCode command passthrough and a `native` escape hatch.
- Isolated OCX config, data, state, cache and temporary paths.
- `doctor`, `version`, `update`, `upstream`, `voice`, `index`, `memory`, `security`, `verify`, `model`, `eval`, `config` and `native`.
- Local incremental index with symbols, imports, references, impact and explain.
- Project-scoped memory with FTS, categories, provenance, export/import and secret rejection.
- Secret scanning, dependency inventory/OSV, policy profile, audit log, server/sandbox inspection and security reports.
- Project-aware verification with changed/staged modes, security integration, timeouts and JSON/Markdown evidence.
- Model recommendations from live metadata, local benchmarks and an evaluation harness.
- Local voice input with whisper.cpp, arbitrary Whisper language codes, microphone selection, editable transcript insertion, optional Piper speech output and cleanup.
- TUI slash commands: `/voice`, `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/model`, `/config`, `/upstream`.
- `/model` opens a searchable model list rather than raw command help.

### Voice recording UX added in this session

- `/voice` has explicit start/stop, microphone selection, language selection, setup, status, devices, models, transcription, speech output and cleanup.
- Recording is not fixed to ten seconds or three languages.
- Every two- or three-letter Whisper language code is accepted, plus `auto`; common language names are mapped to codes.
- Microphone and language preferences persist across TUI restarts.
- While recording, the prompt footer shows:
  - a red `● REC` indicator;
  - a live 16-bar waveform;
  - elapsed time such as `0m04s`;
  - the selected microphone and language;
  - a clickable `■ Stop` button.
- The waveform samples the live PCM tail every 90 ms on a -60 dBFS to 0 dBFS scale with decay smoothing.
- Clicking `■ Stop` stops recording on mouse release and opens the editable transcript dialog. `/voice stop` remains available.
- The transcript dialog can be edited; pressing Enter inserts the text into the focused composer without submitting it.

### Voice intelligence overhaul (production-completion pass)

- Audio preprocessing removes DC offset, applies capped gain normalisation and reports clipping, RMS and silence.
- Silent recordings skip inference.
- A pinned Silero VAD model (`ggml-silero-v6.2.0.bin`) is downloaded and hash-verified; VAD is used automatically at 30 s+ and skipped for short dictation.
- Long recordings now parse whisper.cpp JSON output and preserve all segments. The old `-otxt -nt` path truncated a 34 s sample to the first segment.
- Hardware profiles: lightweight (tiny), balanced (base), high_accuracy (small), custom.
- Explicit `--model` now overrides the configured model instead of being silently ignored.
- Project vocabulary prompts are built from the local index (paths + symbols) and passed only to the local engine.
- Developer-term normalisation protects URLs, paths and function calls.
- Mixed Arabic/English technical loanwords are rewritten to Latin script before review; ordinary Arabic is not translated.
- `ocx voice config`, `profiles`, `vad` and `benchmark` are implemented.
- TUI model picker and retry/discard for failed transcriptions are implemented.
- Base + prompt: WER `0.153`, CER `0.061`, identifier accuracy `0.722`.
- Small + prompt: WER `0.103`, CER `0.046`, identifier accuracy `0.833` (about 3.3x slower).
- Long 34 s sample: WER 0, all five segments; VAD enabled 9.2 s vs 10.4 s without.
- Project-index prompt produced an exact English technical transcript with `src/auth/login.ts` and `validateUser`.
- Arabic remains poor with base/small and is explicitly not claimed as production-grade.

## Verification evidence

### TUI spoken dictation

A real end-to-end TUI test was run against the built binary:

1. Started `ocx --standalone` in a PTY.
2. Set the language to English.
3. Started `/voice start`; the footer showed `● REC` and the live meter.
4. Played the six-second `test-en.wav` sample through the default Realtek speakers while recording from the Realtek microphone array.
5. Ran `/voice stop`.
6. The editable `Voice transcript` dialog opened.
7. Pressed Enter.
8. The composer contained the exact text:

```text
Hello World. This is a local transcription test for OCX.
```

The toast `Transcript inserted. Nothing was submitted.` was shown. This verifies real spoken dictation through the TUI, not only silent or ambient capture. The test audio device was restored to its original default after the run.

A separate real SGR mouse-click test on `■ Stop` changed the footer to `Stopping and transcribing locally…` and opened the same editable transcript dialog.

### Automated tests and checks

| Check | Result |
| --- | --- |
| OCX unit/fuzz tests | **109 pass, 0 fail**, 843 expectations, 33 files |
| Fuzz tests | **4 pass**, 2,000 deterministic random cases across WAV, JSONC, update manifests and language codes |
| CLI contract + TUI command tests | **6 pass, 0 fail**, 56 expectations |
| TUI plugin/keymap tests | **5 pass, 0 fail** |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| `bun run check` (`verify:separation` + `verify:repo`) | pass |
| Full TUI suite | 8 environment-sensitive failures on this host; targeted plugin/keymap tests pass |

### Real-project verification

A copy of the OCX package was placed outside the git repository and verified with the built binary:

```text
ocx verify --yes --format json
```

Result: `2/2` checks passed, `0` failed. The typecheck passed and the test check ran **109 tests across 33 files** with **0 failures**. This is a real project tree, not the three-file fixture used earlier.

### Index benchmarks

The index was built on real OpenCode source copies, outside git so the measured file set is explicit:

| Input | Files indexed | Symbols | Index duration |
| --- | ---: | ---: | ---: |
| OCX package copy | 71 | 1,236 | 312 ms |
| `packages/tui/src` copy | 305 | 8,389 | 5,899 ms |
| `packages/app/src` copy | 1,050 | 23,280 | 41,333 ms |

This is useful scaling evidence, but it is not a completion benchmark for the full OpenCode monorepo. A full repository index previously ran for more than 30 minutes and was stopped.

### Static analysis

| Tool | Scope | Result |
| --- | --- | --- |
| Gitleaks `8.21.2` | `overlay/` and `scripts/`, no git | **0 leaks** |
| Semgrep `1.187.0` | `p/typescript` on OCX source | **0 findings** |
| Trivy `0.76.2` | upstream lockfile, vulnerability scan | **35 findings: 15 high, 17 medium, 3 low, 0 critical** |
| OCX secret scanner | full repository and fixture | no secret values in output; synthetic fixture findings only |
| OSV dependency scan | 2,058 packages | 59 findings: 25 high, 29 medium, 5 low, 0 critical; triaged in `vulnerability-findings.md` |

The Trivy findings are in `undici` and `sharp` lockfile entries. They are the same non-shipped or development/site-tooling areas already triaged in the OSV report. The CLI uses a different `undici` line. No critical finding was returned. These scans are not proof that no vulnerabilities exist.

### Signed release artifacts

A project-local Ed25519 release key was generated for this session. The private key is **not** committed; it is at:

```text
%USERPROFILE%\.local\share\ocx\keys\ocx-release-private.pem
```

The public key is committed at `docs/release-signing-key.pub` and copied into the release artifacts as `release-signing-key.pub`.

The package step produced and verified `SHA256SUMS.sig`. The verifier reported:

```text
verified 6 artifact(s) and the checksum signature
```

### Local HTTPS update check

A signed `ocx-update-manifest` was generated for a local HTTPS test channel and checked with the built binary and the public key. The result was:

```json
{
  "endpoint": "https://localhost:8443/ocx/update-manifest.json",
  "current": "0.1.0",
  "latest": "0.1.0",
  "updateAvailable": false,
  "channel": "stable",
  "signatureVerified": true
}
```

This verifies manifest parsing, HTTPS transport, host matching and Ed25519 signature verification. It does **not** establish a public update channel.

## Artifacts

Built from build commit `557df4a` with Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,311,040 | `c42c39f40255ad5a3867d5b59de679dfa1142539de6972410f74f5a104712e36` |
| win32-arm64 | 229,522,944 | `ff9763c5ea740dd1382095f0d96b8c025da3169493fee57126de249d7028eb1f` |
| darwin-arm64 | 215,162,978 | `b91dd125714edbb60c2cb7127e77e7567d56ea0b0147f13f3e923bc382e9b237` |
| darwin-x64 | 215,608,800 | `ce2f050d35480ae8cbcec65722172974a269257647f669ab5fc2665a8d23327d` |
| linux-x64 | 249,104,560 | `eb0b64bae402ef5ea758c4d133771a1ce6bd434f8e3d755e1ec178369ab4ab6a` |
| linux-arm64 | 243,452,920 | `eb1ef960bae45b6edfeec3c1a01b8de7fa4905bdbba4c892d5ccafd9c366ea39` |

`artifacts/` also contains `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`.

The installed host binary is the signed `win32-x64` artifact and reports build `557df4a`.

## What remains

These items are still open and are not claimed as complete:

1. **Cross-platform execution.** The five non-Windows artifacts were built and architecture-checked, but not executed. WSL, Docker and Podman are unavailable on this host, so Linux execution could not be performed here.
2. **GitHub Actions.** The workflows pass `actionlint`, but they have not run on GitHub. No remote or GitHub credentials are configured.
3. **Official public signing identity.** The release key is project-local and was generated in this session; it is not an externally audited or independently trusted key.
4. **Public update channel.** A signed local HTTPS manifest was verified, but no public channel is published.
5. **External human security/license audit.** Not performed.
6. **Written acceptance of OSV findings.** The remaining conditional `zod` high and `minimatch` medium findings still need maintainer acceptance before v1.0.0.
7. **OS-level sandbox.** `ocx security sandbox` reports capability but no verified isolation backend; WSL is not usable as a Windows sandbox here.
8. **Cross-platform voice and installers.** Microphone capture, Unix installer execution and updater rollback were not run on macOS/Linux.
9. **Full regression suite.** Upstream CLI reports 416 pass, 20 skip, 5 fail, 1 error on this host; the full TUI suite has 8 environment-sensitive failures. These need clean-runner resolution or explicit documentation.
10. **Byte-for-byte reproducibility.** A rebuild of the same source produced a different binary hash. Each artifact is hash-verified, but deterministic rebuilds are not proven.
11. **Large-repository index completion.** The 1,050-file benchmark completes in 41 s; the full monorepo index did not complete within 30 minutes.
12. **Plan-completeness commands.** `ocx integrate status|install|uninstall` is deferred; the standalone architecture does not install into an existing OpenCode `cli.json`.
13. **Natural-speech Arabic/Algerian/mixed corpus.** The current Arabic result is from a synthetic Piper sample and remains poor with base/small. Human-verified dialect recordings are required.
14. **Publication.** The repository is clean and tagged locally, but there is no `origin` remote and nothing has been pushed or released.

## Honest conclusion

This is a working `0.1.0` engineering release. The Windows x64 host artifact is verified, the TUI voice path has real spoken-dictation evidence, project-prompt technical transcription is exact on the tested English sentence, long recordings preserve all segments, the release artifacts are signed with a project-local key, and the main verification and static-analysis checks pass. Arabic accuracy is not production-grade with the tested base/small models.

It is not a v1.0.0 production release. The plan's Phase 7 gate still requires native cross-platform execution, real CI, an external audit, a publicly trusted release channel, OS-level isolation evidence, full regression closure and reproducibility. No scanner, fuzz run or test suite proves the absence of defects.
