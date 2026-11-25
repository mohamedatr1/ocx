# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- The repository has no remote; a downloader must add their own origin.
- The host binary was built from source commit `45abf10`; later commits are documentation only.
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

Built from this repository's `45abf10` overlay tree with build commit `45abf10` and Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | --- | --- |
| win32-x64 | 252,187,648 | `101bd3d10cf4eb824ba3fdc2624bfb9b9ac9fac067ff1e29026fee6b214abb6d` |
| win32-arm64 | 229,391,872 | `9b87f2016195d95024cfc4431f718468eb5085fc698a377695d31318ae2a9bd5` |
| darwin-arm64 | 215,030,882 | `1560f177d58b0f9027200eb57ec184edb32fcc59d8979f6609d5e259436a3149` |
| darwin-x64 | 215,494,112 | `5267f00279daaad665bd2e9e6bdf5ff3561f477b7bf325cc55db34d68aa87dcf` |
| linux-x64 | 248,973,488 | `2e4178410ad47b60e4cfff0743c1673d1d31d5711ca59355aba50a1b9600ce10` |
| linux-arm64 | 243,321,848 | `0bf1fff5dac2814d7605a1e4a6d8e5d261148d016875f9577629b67c0b1b34dc` |

`artifacts/` contains the six target directories plus `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json`. The unsigned package verification passed; no official signing key is configured.

A rebuild of the same host source and commit produced a different binary hash, so byte-for-byte reproducibility is **not yet verified**. Treat each published artifact as the exact tested artifact, not as a deterministic rebuild of another one.

## Host checks

- `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `45abf10`.
- TUI PTY smoke against the standalone artifact:
  - `/voice` appears in slash completion and opens the full menu with Start recording, Choose microphone and Choose language;
  - language selection opens a scrollable list including German (de) and an "Other language code" option; microphone selection lists the detected devices;
  - `/voice start` records with the real system microphone, shows a live 16-bar REC waveform, elapsed timer and microphone label, and `/voice stop` stops, transcribes and reports no speech for a silent capture;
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
