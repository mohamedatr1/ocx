# OCX

[![ocx-ci](https://github.com/mohamedatr1/ocx/actions/workflows/ocx-ci.yml/badge.svg)](https://github.com/mohamedatr1/ocx/actions/workflows/ocx-ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

OCX is an independent, local-first extension project for OpenCode. It is not an official OpenCode release and does not require an OCX account, hosted service, or telemetry endpoint.

> **Status: 1.0.0-rc.1 — INTERNAL VALIDATION READY, not production ready.** Artifact build `251b3d9a40`; exact acceptance `251b3d9a40`; 270 OCX tests pass; six artifacts identity-verified. OCX now runs in its own engine/session/service namespace (`service-ocx.json`, separate port), so it can coexist with OpenCode. Android release APK/AAB were rebuilt from the current source tree and the APK v2 signature verified; Android unit tests pass in hosted CI; physical-device validation remains blocked. Hosted CI is green for the prior feature build (run `46527195985`, 9/9 jobs at `4b9aaac`); a rerun for the profile-import commit failed at GitHub runner startup (no job steps executed). Hosted release builds six targets and verifies source; its assembly/signing is blocked by the absent owner signing secret, while local artifacts are project-key signed. Human multilingual voice, physical Android, independent review and a real external agent remain externally blocked. See [`reports/FINAL_REPORT.md`](reports/FINAL_REPORT.md), [`docs/engineering/OCX_FINAL_REVIEW.md`](docs/engineering/OCX_FINAL_REVIEW.md) and [`docs/OCX_ISOLATION.md`](docs/OCX_ISOLATION.md).

OCX is an **overlay repository**. Upstream OpenCode is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) and cloned into `upstream/`. OCX code lives in `overlay/`; changes to upstream files are limited to the small, reviewable patch series in `patches/`.

## What OCX adds

- Local voice dictation: whisper.cpp, pinned models, Silero speech detection, speech-only auto gain, non-speech masking, Arabic-aware cleanup, boilerplate-hallucination rejection, optional AI transcript polish, a visible transcription/polish progress panel, editable transcript review, and a live microphone meter.
- Project index: FTS search, symbols, imports, references, impact and `explain`, AST-backed JS/TS call edges and persisted test links, backed by a local SQLite database.
- Project memory: opt-in, project-scoped notes with provenance, expiry, proposal evaluation/comparison, owner approval, export/import v2 and secret rejection.
- Durable workflows: checkpoints, ownership conflicts, evidence freshness, activity timeline, and an explicitly approved external-agent runner.
- Security tooling: secret scanning with redaction, dependency/OSV inventory, policy profiles, audit log, server/sandbox inspection.
- Runtime isolation: OCX keeps its own engine data, sessions, config, state and `service-ocx.json`; it can run alongside OpenCode without sharing its service/database.
- Verification gate: ecosystem-aware checks, changed/staged modes, JSON/Markdown evidence, and security integration.
- Model routing, local benchmarks and an evaluation harness.
- Prompt completion: local ghost-text word and next-word suggestions in the composer, plus a suggested next prompt after an assistant turn finishes. Accept either with `Tab` or `Right`; learned from your own prompts plus bundled English and software-term priors.
- TUI commands: `/complete`, `/voice`, `/ocx` (including `/ocx activity`), `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/model`, `/config`, `/upstream`.

Everything is local by default. Dictation and completion never submit automatically.

### Prompt completion

As you type in the TUI composer, OCX shows the rest of the current word or a likely next word in muted text immediately after the cursor. Next-word suggestions work without history, for example `I want ` → `to` and `run the ` → `tests`, from a bundled prompt-phrase prior. Accepted next words add a trailing space so suggestions can be chained. When an assistant turn finishes and the composer is empty, it offers a short next-move prompt such as `Run the tests`, `Review the changes` or `Commit the changes`; an offered action is extracted instead of always answering "Yes". Press `Tab` or `→` to accept; keep typing or move the cursor to ignore it. The feature is on by default and runs entirely on-device: the predictor uses bundled spoken-English, software-term and prompt-phrase priors plus an n-gram model learned from session prompts stored by OpenCode. It does not call a model or an API.

```text
/complete                  toggle suggestions
/complete on|off           set the default explicitly
/complete shell on|off     include shell-mode command completion
/complete clear            forget learned words and word pairs
/complete clear casing     forget learned capitalization
/complete status           show whether the composer is detected and why a suggestion is or is not available
```

Completion is built on the MIT-licensed [opencode-quill](https://github.com/ozandogrultan/opencode-quill) predictor and ghost-text renderer; attribution and license text are in `overlay/packages/cli/src/ocx/complete/LICENSE`.

## Requirements

| Requirement | Notes |
| --- | --- |
| Bun `1.4.4` | Required by the pinned upstream and this repository. |
| Git | Needed to clone the pinned upstream. |
| Windows x64, Linux x64, or macOS | Prebuilt artifacts exist for six targets; see the platform matrix below. |
| ffmpeg (Windows/macOS) or `arecord`/`parecord` (Linux) | Microphone capture for voice. |
| Disk space | Roughly 1 GB for the base voice stack; `small` adds about 488 MB. |

## Install

### From a release

Download the archive for your platform from the [`ocx-v1.0.0-rc.1` release](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0-rc.1), then extract it. The release includes `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json`, the public key and the SBOM.

Windows:

```powershell
# Extract the release archive, then run the binary directly:
.\ocx-windows-x64\bin\ocx.exe version --json

# Optional: install to %LOCALAPPDATA%\ocx\bin and add it to the user PATH.
git clone https://github.com/mohamedatr1/ocx.git
.\ocx\overlay\packaging\install.ps1 -Binary .\ocx-windows-x64\bin\ocx.exe
```

Unix (Linux/macOS):

```sh
chmod +x ocx-linux-x64/bin/ocx
./ocx-linux-x64/bin/ocx version --json

# Optional local install:
git clone https://github.com/mohamedatr1/ocx.git
./ocx/overlay/packaging/install.sh --binary ./ocx-linux-x64/bin/ocx
```

The installers copy the existing OpenCode global config and provider credentials into OCX once, without changing OpenCode. If you run the binary directly, trigger the same additive import with `OCX_IMPORT_OPENCODE=1 ocx version --json` (`$env:OCX_IMPORT_OPENCODE = "1"` in PowerShell). Existing OCX files are not overwritten; OpenCode sessions and databases are not copied. See [docs/installation.md](docs/installation.md#existing-opencode-profile).

The binaries are not code-signed by a public certificate authority. Windows SmartScreen and macOS Gatekeeper may warn. Only bypass those warnings if you trust the source and have verified the checksums below.

### From source

```powershell
git clone https://github.com/mohamedatr1/ocx.git
cd ocx
bun run upstream
bun run build
```

The host binary is written to `artifacts/ocx-<platform>-<arch>/bin/ocx[.exe]`.

Build all six targets:

```powershell
bun run build --all --package
```

`--package` writes `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json`. Set `OCX_RELEASE_SIGNING_KEY` and `OCX_RELEASE_PUBLIC_KEY` to sign the checksum file; see [docs/release-signing.md](docs/release-signing.md).

### Manual build steps

Use these when you need to inspect or modify the applied upstream tree:

```powershell
bun run upstream
bun run apply
bun install --cwd upstream --frozen-lockfile
bun run --cwd upstream build:ocx
```

For an offline or mirrored upstream checkout, set `OCX_UPSTREAM_SOURCE` to a local clone containing the pinned commit.

## First run

```powershell
ocx version --json
ocx doctor
ocx
```

`ocx` starts the familiar OpenCode TUI. The OCX commands are additive. Inside the TUI:

```text
/voice                 recording, microphone/model/language, status and setup
/voice start           begin recording with no fixed duration
/voice stop            stop, transcribe locally, review and insert
/voice mic             choose a detected microphone
/voice model            choose an installed model
/voice language en     set any Whisper language code
/voice polish on|off   AI-clean the transcript with the selected TUI model
/voice polish status   show the polish model and privacy state
/voice retry           retry a failed transcription
/voice discard         delete a failed recording
```

## Local voice setup

Voice requires a local whisper.cpp engine, a speech model and a microphone recorder. `voice setup` downloads the pinned engine, model and Silero VAD model, verifies SHA-256 hashes, and writes the paths to your config.

```powershell
ocx voice setup --profile balanced --yes
ocx voice devices
ocx voice status
```

Profiles:

| Profile | Model | Use |
| --- | --- | --- |
| `lightweight` | `tiny` | Fastest, lowest memory. Short commands only. |
| `balanced` | `base` | Recommended default on CPU. |
| `high_accuracy` | `small` | Better accuracy, roughly 3x slower on CPU. |
| `arabic_dialectal` | experimental | Arabic/MSA/dialectal fine-tune; not production-grade. |
| `custom` | any installed model | Explicit model selection. |

Voice behavior:

- `voice.autoGain` defaults to `true`: Silero confirms speech, then only speech regions are boosted toward a safe peak (up to +32 dB). Pauses and room noise are masked, not decoded.
- `voice.decode` supports `fast`, `balanced` (default) and `accurate`.
- Noise-only recordings return an empty transcript instead of amplified hallucinations.
- Known Arabic/English/French subtitle and subscribe boilerplate is rejected before insertion; multi-word segments below `0.3` token confidence are discarded; Arabic spelling and punctuation errors common to small models are repaired locally.
- Arabic/English code-switching uses a concise bilingual prompt plus an expanded loanword normalizer (`code`, `bug`, `build`, `package`, `GPU`, `OCX`, ...) without dumping project paths into the Arabic prompt.
- A words-per-second and repeated-phrase guard rejects implausible transcripts before insertion.
- A persistent progress panel shows audio preparation, speech detection, local transcription, and AI cleanup stages with elapsed time.
- `voice.polish: "ai"` optionally sends only the transcript to the selected TUI model for professional cleanup. Audio never leaves the machine. Review always happens before insertion.
- The review dialog reports a large quiet-input boost and the auto-detected language. Nothing is submitted automatically.

Quiet microphone? Raise the OS input level or select another device with `/voice mic`. Webcam and virtual inputs are called out in the recording toast.

See [docs/voice.md](docs/voice.md) and [docs/voice/USER_GUIDE.md](docs/voice/USER_GUIDE.md).

## Configuration

OCX keeps its own XDG-style roots under `ocx/`:

| Data | Default |
| --- | --- |
| Config | `~/.config/ocx` |
| Data | `~/.local/share/ocx` |
| State | `~/.local/state/ocx` |
| Cache | `~/.cache/ocx` |
| Temporary recordings | the OS temp directory |

```powershell
ocx config show
ocx config get voice.decode
ocx config set voice.decode balanced
ocx config set voice.autoGain true
ocx config set voice.language en
```

`OCX_CONFIG_DIR`, `OCX_DATA_DIR`, `OCX_STATE_DIR`, `OCX_CACHE_DIR` and `OCX_TMP_DIR` override the defaults. See [docs/configuration.md](docs/configuration.md).

## Verify a release

See [release evidence and rollback](docs/release-evidence.md), [license policy](docs/security/license-policy.md) and the [optional asset policy](docs/optional-assets.md). Read [release scope and evidence limits](docs/RELEASE_SCOPE.md) before treating any artifact as production-supported.

The 1.0.0-rc.1 artifacts are signed with a project-local Ed25519 key. Public key: [docs/release-signing-key.pub](docs/release-signing-key.pub).

```powershell
Get-FileHash .\ocx-windows-x64\bin\ocx.exe -Algorithm SHA256
bun run overlay/script/ocx-verify-release.ts artifacts docs/release-signing-key.pub
```

```sh
sha256sum -c SHA256SUMS
bun run overlay/script/ocx-verify-release.ts artifacts docs/release-signing-key.pub
```

The verifier checks every checksum and the checksum signature. It reports `no signature present` if you downloaded only the unsigned CI build. The project-local key is not an externally audited identity and is not a public update-channel trust anchor.

## Build, test and CI

```powershell
bun run check
bun run --cwd upstream typecheck
bun test --cwd upstream/packages/ocx
bun test --cwd upstream/packages/cli test/ocx-contract.test.ts test/ocx-tui.test.ts
bun run build
```

CI (`.github/workflows/ocx-ci.yml`) runs on:

- Ubuntu 24.04 x64 and ARM64
- Windows 2022 x64 and Windows 11 ARM64
- macOS 15 Intel and Apple Silicon

It runs the OCX suite, CLI/TUI contract tests, full upstream typecheck, lint, separation checks, a host build and a smoke test. The release workflow cross-builds the six targets and can sign checksums when repository secrets are configured.

## Platform validation

| Target | Build | Executed |
| --- | --- | --- |
| Windows x64 | yes | locally and in CI |
| Linux x64 | yes | locally built cross-target, executed in CI |
| macOS x64 | yes | executed in CI on Intel |
| Windows ARM64 | yes | executed in CI |
| macOS ARM64 | yes | executed in CI on Apple Silicon |
| Linux ARM64 | yes | executed in CI |
| Android | release APK/AAB | unit tests in CI; physical device/cellular blocked |

Voice accuracy evidence is synthetic (Windows SAPI and Piper). Arabic is functional but not production-grade; a human-verified natural-speech corpus is still required. See [docs/voice/BENCHMARK_RESULTS.md](docs/voice/BENCHMARK_RESULTS.md).


## OCX Remote (Android)

OCX Remote lets an Android phone control the real OCX/OpenCode environment on
your computer over a private Tailscale/WireGuard route or an explicitly enabled
secure OpenTunnel route. The computer remains the execution host. Pairing uses a
single-use five-minute QR code and a non-exportable ECDSA key in Android
Keystore; the phone never receives the OpenCode password or a server-wide
session token.

```bash
ocx service start
ocx remote start
ocx remote pair                 # scan and approve
ocx remote pair --remote        # cross-network tunnel after explicit consent
# in the TUI: /pair              show address, code and QR without blocking
#             /pair pending      list scanned devices
#             /pair approve      approve a device after scanning
```

The companion exposes a narrow, project-scoped `/v1` API and filters the
volatile upstream event feed. Live chat, tool events, permission approvals,
agents/models, files and diffs are supported. Computer-files browsing includes
“new session here” for any accessible host folder, voice dictation uses the
phone recognizer, and registered OpenCode commands run against the active
session only when the device has the explicit non-default `commands` scope. The remote terminal, file writes and
Git mutations are intentionally not exposed in this release. See
[docs/remote/README.md](docs/remote/README.md) and
[docs/remote/SECURITY_MODEL.md](docs/remote/SECURITY_MODEL.md).

Android source and build instructions are in `remote/android/`. The initial
release is `1.0.0-rc.1`; a genuinely different-network phone test and physical
device UX validation remain release gates.

![OCX Remote onboarding](docs/remote/screenshots/onboarding.png)

## Security and privacy

- No telemetry, no mandatory cloud, no account.
- Voice audio stays on the machine. Transcripts stay local unless you explicitly enable `voice.polish: "ai"` in the TUI, which sends only the transcript to the configured model provider for cleanup.
- Secret scanning never prints the secret value; it reports rule, file, line and a fingerprint.
- The security profile edits the global OpenCode config only on explicit command, with a backup and exact-rule removal.
- There is no OS-level sandbox backend. OCX reports capability, not isolation.
- The release key is project-local; there is no external security/license audit or public update channel yet.

See [SECURITY.md](SECURITY.md) and [docs/security.md](docs/security.md).

## Project layout

| Path | Purpose |
| --- | --- |
| `overlay/` | OCX-owned services, CLI handlers, TUI commands, docs-adjacent scripts and packaging |
| `patches/` | Numbered patches against the pinned upstream files |
| `scripts/` | Upstream pin, overlay apply, build, package and repository checks |
| `upstream/` | Generated pinned OpenCode checkout, ignored by Git |
| `artifacts/` | Generated build output, ignored by Git |
| `docs/`, `reports/` | User and audit documentation |

## Upstream sync

The only supported base is the commit in `upstream.lock`.

```powershell
bun run upstream
bun run apply
bun run verify:separation
```

Do not edit `upstream/` by hand: it is a generated, ignored checkout. The patch allowlist is enforced by `scripts/verify-separation.ts`.

## Publishing a release

The release repository is [mohamedatr1/ocx](https://github.com/mohamedatr1/ocx).

```sh
git push origin main
git push origin ocx-v1.0.0-rc.1
```

Then create a GitHub pre-release for `ocx-v1.0.0-rc.1` and attach the signed artifacts:

- the six platform binaries, packaged as `.zip` or `.tar.gz`
- `SHA256SUMS`
- `SHA256SUMS.sig`
- `release-manifest.json`
- `release-signing-key.pub`
- `sbom.cdx.json`

Before announcing the release, make the repository public and enable private vulnerability reporting and secret scanning in the repository settings.

`artifacts/`, `upstream/`, `install/` and `.cache/` are ignored by Git and must not be committed. Never commit or upload the private signing key. See [RELEASING.md](RELEASING.md).

## Ownership, contributing and license

People who download OCX own their installation and their data. See [OWNERSHIP.md](OWNERSHIP.md) and [GOVERNANCE.md](GOVERNANCE.md).

- [CONTRIBUTING.md](CONTRIBUTING.md) explains the overlay/patch workflow.
- [SECURITY.md](SECURITY.md) explains private vulnerability reporting.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) applies to project spaces.
- [RELEASING.md](RELEASING.md) covers target builds, signing, checksums and publication.

MIT. See [LICENSE](LICENSE). OpenCode is MIT licensed; its copyright notice is retained.
