# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- The repository has no remote; a downloader must add their own origin.
- The host binary was built from source commit `17aef38`; later commits are documentation only.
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

Built from this repository's `17aef38` overlay tree with build commit `17aef38` and Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | --- | --- |
| win32-x64 | 252,199,424 | `5fbaab81de525b5c727e91910a9a9d0adb91234b6d8af269c8cd67756a9f423a` |
| win32-arm64 | 229,405,184 | `0fe008dbda66b875a1513d5e7fbb19ce4ac7ba004c6f4aafd2a1300db1bcba80` |
| darwin-arm64 | 215,047,394 | `790fca088f96c74af4675a8e5e7d802e7459675c3edd2b372bda3c9e7a6a54d8` |
| darwin-x64 | 215,494,112 | `e68164d3c883edefc91126cc5136a302b92c69af4a7a87b2ee512933c40837a3` |
| linux-x64 | 248,989,872 | `4f94bb138bd1d32ce0e23825cdc7998e7ede79d8684d71cb2f96b57183c9d077` |
| linux-arm64 | 243,321,848 | `b2da4df35e9d014684b9cb03662023e51e235b3bc94cdcbc1bd10050ff2379d9` |

`artifacts/` contains the six target directories plus `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json`. The unsigned package verification passed; no official signing key is configured.

A rebuild of the same host source and commit produced a different binary hash, so byte-for-byte reproducibility is **not yet verified**. Treat each published artifact as the exact tested artifact, not as a deterministic rebuild of another one.

## Host checks

- `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `17aef38`.
- TUI PTY smoke against the standalone artifact:
  - `/voice` appears in slash completion and opens the full menu with Start recording, Choose microphone and Choose language;
  - language selection opens a scrollable list including German (de) and an "Other language code" option; microphone selection lists the detected devices;
  - `/voice start` records with the real system microphone, shows a live 16-bar REC waveform, elapsed timer, microphone label and clickable **■ Stop** button, and `/voice stop` stops, transcribes and reports no speech for a silent capture;
  - a real SGR mouse click on the **■ Stop** button changed the footer to "Stopping and transcribing locally…" and opened the editable Voice transcript dialog;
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
- Real spoken dictation through the TUI with a local engine; the development fork has CLI `voice dictate` transcription evidence, and the standalone TUI was checked for recording, the live meter/stop button and empty-capture handling only.

The inherited `reports/` files describe the development fork's host evidence. This file describes the standalone overlay build.
