# OCX

OCX is an independent, local-first extension project for OpenCode. It is not an official OpenCode release, and it does not require an OCX account, hosted service, or telemetry endpoint.

> **Status: 0.1.0 engineering release.** The Windows x64 host artifact is built, installed and exercised. The other five targets are built but not executed on their native operating systems. The 0.1.0 artifacts are signed with a project-local key; no public update channel or externally audited identity is configured. See `reports/session-final-report.md` and `reports/standalone-validation.md` before treating this as production software.

This repository is the **OCX-owned overlay**. Upstream OpenCode is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) and kept in `upstream/`. OCX code lives in `overlay/`; changes to upstream files are limited to the small, reviewable patch series in `patches/`.

This repository has **no remote configured**. Add your own origin before pushing:

```sh
git remote add origin <your-own-repository-url>
```

Do not point `origin` at the upstream OpenCode repository.

## Ownership

People who download OCX own their installation and their data. See `OWNERSHIP.md` and `GOVERNANCE.md`.

- OCX-specific code is MIT licensed. Upstream notices are retained.
- No telemetry, no mandatory cloud, no account.
- Config, index, memory, voice models, recordings and transcripts live in user-controlled directories.
- Releases can be self-hosted and signed with your own key.
- The source is complete and forkable; build instructions are in this repository.

## Project layout

| Path | Purpose |
| --- | --- |
| `overlay/` | OCX-owned services, CLI handlers, TUI commands, docs-adjacent scripts and packaging |
| `patches/` | Numbered patches against the pinned upstream files |
| `scripts/` | Upstream pin, overlay apply, build, package and repository checks |
| `upstream/` | Generated pinned OpenCode checkout, ignored by Git |
| `artifacts/` | Generated build output, ignored by Git |
| `docs/`, `reports/` | User and audit documentation |

## Build

Requirements: Bun `1.4.4`, Git, and the platform toolchain used by OpenCode.

```powershell
bun run upstream
bun run apply
bun install --cwd upstream --frozen-lockfile
bun run --cwd upstream build:ocx
```

For an offline or mirrored upstream checkout, set `OCX_UPSTREAM_SOURCE` to a local clone containing the pinned commit.

`bun run build` performs those steps and copies the host artifact to `artifacts/`:

```powershell
bun run build
```

The resulting host binary is under `artifacts/ocx-<platform>-<arch>/bin/ocx[.exe]`.

Build all six targets and package them:

```powershell
bun run build --all
bun run package
```

## Run

```powershell
cd C:\path\to\your\project
& "F:\path\to\ocx.exe"
```

Inside the TUI, `/voice` opens local dictation and `/ocx` exposes the OCX command families. `ocx doctor`, `ocx index`, `ocx memory`, `ocx security`, `ocx verify`, `ocx model`, `ocx eval` and `ocx config` are available from the terminal.

Voice is local after setup:

```powershell
ocx voice setup --profile balanced --yes
ocx voice status
ocx voice profiles
ocx voice benchmark --manifest manifest.json --model base --json
```

In the TUI:

```text
/voice                 start/stop, choose microphone/model/language, status and setup
/voice start           begin recording with no fixed duration
/voice stop            stop, transcribe locally, review and insert
/voice retry           retry a failed transcription
/voice discard         delete a failed recording
/voice mic             choose a detected microphone
/voice model           choose an installed model
/voice language de     set any two- or three-letter Whisper code
```

`/voice start` records until `/voice stop`. A live microphone waveform, elapsed timer, selected microphone and language appear in the prompt footer while recording, with a clickable **■ Stop** button. Every Whisper language code is accepted, and the selected microphone and language persist across TUI restarts. Voice needs a microphone recorder (`ffmpeg` on Windows/macOS, `arecord`/`parecord` on Linux), a local whisper.cpp engine and a downloaded speech model. `voice setup` also downloads a pinned Silero VAD model; VAD is used automatically for recordings of 30 seconds or more. If the project has an OCX index, dictation uses an index-derived local vocabulary prompt to preserve paths and identifiers.

## Upstream sync

The only supported base is the commit in `upstream.lock`.

```powershell
bun run upstream
bun run apply
bun run verify:separation
```

To move to a newer upstream release, update `upstream.lock`, regenerate the affected patches, and run the full checks. Do not edit `upstream/` by hand: it is a generated, ignored checkout. The patch allowlist is enforced by `scripts/verify-separation.ts`.

## Release

Packaging scripts are in `overlay/script/` and `overlay/packaging/` and are copied into the upstream build tree by `bun run apply`. The release pipeline can produce six target artifacts, checksums, a release manifest, a signed update manifest and a CycloneDX SBOM.

A project-local Ed25519 release key is configured and the 0.1.0 artifacts are signed; no public update channel is published. See `docs/release-signing.md` before publishing or replacing the key.

## Publish this repository

The repository is ready to push; it has no remote configured intentionally.

```sh
git remote add origin https://github.com/<your-account>/<your-repository>.git
git push -u origin main
git push origin ocx-v0.1.0
```

Then create a GitHub release for `ocx-v0.1.0` and upload the contents of `artifacts/`:

- six `ocx-<platform>-<arch>/` directories
- `SHA256SUMS`
- `release-manifest.json`
- `sbom.cdx.json`
- optional `SHA256SUMS.sig` and `release-signing-key.pub` when signed

`artifacts/` and `upstream/` are ignored by Git and must not be committed.

## Documentation

- `docs/quickstart.md`
- `docs/installation.md`
- `docs/cli-reference.md`
- `docs/voice.md`
- `docs/security.md`
- `docs/compatibility.md`
- `reports/standalone-validation.md`
- `reports/final-summary.md` (development-fork evidence)

## Contributing, security and releases

- `CONTRIBUTING.md` explains the overlay/patch workflow.
- `SECURITY.md` explains private vulnerability reporting.
- `CODE_OF_CONDUCT.md` applies to project spaces.
- `RELEASING.md` covers target builds, signing keys, checksums and publication.

## License

MIT. See `LICENSE`. OpenCode is MIT licensed; its copyright notice is retained.
