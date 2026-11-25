# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- The repository has no remote; a downloader must add their own origin.
- The host binary was built from source commit `bb5fbd5`; later commits are documentation only.
- OCX implementation files live under `overlay/`.
- Upstream edits are limited to `patches/` and enforced by `scripts/verify-separation.ts`.
- No remote is configured in this repository. `upstream/` is an ignored generated checkout.

## Build performed

```text
bun run upstream       # local pinned checkout; CI clones the same commit
bun run apply          # overlay + 8 patches
bun run build --all    # six targets, host Windows x64
bun run package        # manifests, checksums, SBOM, signature when configured
```

## Artifacts

Built from this repository's `bb5fbd5` overlay tree with build commit `bb5fbd5` and Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | --- | --- |
| win32-x64 | 252,198,400 | `e7457c4d2530ff03de310daf5fdb6a2e5174d14ff3980a71907ff714d04c41ba` |
| win32-arm64 | 229,404,160 | `8ce6cc06d953aab61d16e989356d17cd302705328af2bdf548009f785d71d7bc` |
| darwin-arm64 | 215,047,394 | `034e06ce842e9c325b96f8de85fddef272ecc4983d7f5c971024a8abc143c4f7` |
| darwin-x64 | 215,494,112 | `9b75f56d4c41f547c3efc9c862f00a82f1ea76a5fd8f2b09a603d2da6e3e65ad` |
| linux-x64 | 248,985,776 | `d3735153a4db9f18bf202b4fd19b30029205d928a165ea7c4a738e3af004dd0e` |
| linux-arm64 | 243,321,848 | `43da31a47f0cb20d7dd0cf02a7f92395ac7d1402635b7661f338d82ada0945a2` |

`artifacts/` contains the six target directories plus `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json`. The unsigned package verification passed; no official signing key is configured.

A rebuild of the same host source and commit produced a different binary hash, so byte-for-byte reproducibility is **not yet verified**. Treat each published artifact as the exact tested artifact, not as a deterministic rebuild of another one.

## Host checks

- `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `bb5fbd5`.
- TUI PTY smoke against the standalone artifact:
  - `/voice` appears in slash completion and opens the full menu with Start recording, Choose microphone and Choose language;
  - language selection opens a scrollable list including German (de) and an "Other language code" option; microphone selection lists the detected devices;
  - `/voice start` records with the real system microphone, shows a live 16-bar REC waveform, elapsed timer, microphone label and clickable **? Stop** button, and `/voice stop` stops, transcribes and reports no speech for a silent capture;
- `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` were each exercised in the TUI; `/model` opens a searchable list of about 600 models.
- 77 OCX tests, 6 CLI/TUI command tests and the TUI plugin/keymap tests pass in the applied tree.
- `bun run verify:separation` and `bun run verify:repo`: pass.
- A fresh clone of this repository was built with `OCX_UPSTREAM_SOURCE` pointing at a local mirror; the clone contained no ignored OCX source and produced a working host binary.
- `actionlint` on both workflows: pass.
- Build and package completed with `bun install --frozen-lockfile --os=* --cpu=* --libc=*` so cross-target native optional dependencies are present.

## Not verified in this standalone repo

- Executing the five non-host artifacts on their target operating systems.
- Running GitHub Actions.
- An external human security/license audit.
- An official signed update channel.
- Real TUI microphone dictation with a local engine; the development fork has that evidence in `reports/`.

The inherited `reports/` files describe the development fork's host evidence. This file describes the standalone overlay build.
