# OCX

OCX is an independent, local-first extension project for OpenCode. It is not an official OpenCode release, and it does not require an OCX account, hosted service, or telemetry endpoint.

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

## Build

Requirements: Bun `1.4.4`, Git, and the platform toolchain used by OpenCode.

```powershell
bun run upstream
bun run apply
bun install --cwd upstream --frozen-lockfile
bun run --cwd upstream build:ocx
```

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
ocx voice setup --model base --yes
ocx voice status
ocx voice dictate --seconds 10 --language en --yes
```

Voice needs a microphone recorder (`ffmpeg` on Windows/macOS, `arecord`/`parecord` on Linux) and a local whisper.cpp engine/model.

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

No official public update channel or release key is configured in this repository. Use your own HTTPS host and signing key, or publish a signed channel under community governance.

## Documentation

- `docs/quickstart.md`
- `docs/installation.md`
- `docs/cli-reference.md`
- `docs/voice.md`
- `docs/security.md`
- `docs/compatibility.md`
- `reports/standalone-validation.md`
- `reports/final-summary.md` (development-fork evidence)

## License

MIT. See `LICENSE`. OpenCode is MIT licensed; its copyright notice is retained.
