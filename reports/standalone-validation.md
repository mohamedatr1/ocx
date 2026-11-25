# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- The repository has no remote; a downloader must add their own origin.
- The host binary was built from source commit `5efa957`; later commits are documentation and package-metadata only. The binary embeds `5efa957`.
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

Built from this repository's `5efa957` overlay tree with build commit `5efa957` and Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | --- | --- |
| win32-x64 | 252,143,104 | `fd756a39413c666d47175f9433a344306eca9ee420aacbf8fd61248f232e4c99` |
| win32-arm64 | 229,351,936 | `61cf0dfb622e95479aaaa2b490a087b992ff7716887c2131b7d72b4bb65746f6` |
| darwin-arm64 | 214,997,858 | `0834699d081a9e50249d82d9b163723923e16149b7009fcca66a95c6ccc5774e` |
| darwin-x64 | 215,444,960 | `c66a101a34d361120776f166f86d457c65e82d750af67211e0e855914bff48d1` |
| linux-x64 | 248,936,624 | `06b0bfeee788cd5d42029e0823fe1ee0ca683b45706784561be3ae3fb4a5ee38` |
| linux-arm64 | 243,256,312 | `9b83235e2c914bfa1465d1190d160c77d6ef4a1ab75a735b54d3aa9eb3b349c4` |

`artifacts/` contains the six target directories plus `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json`. The unsigned package verification passed; no official signing key is configured.

A rebuild of the same host source and commit produced a different binary hash, so byte-for-byte reproducibility is **not yet verified**. Treat each published artifact as the exact tested artifact, not as a deterministic rebuild of another one.

## Host checks

- `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `5efa957`.
- TUI PTY smoke against the standalone artifact:
  - `/voice` appears in slash completion and opens the full menu with Start recording, Choose microphone and Choose language;
  - language selection opens a scrollable list including German (de) and an "Other language code" option; microphone selection lists the detected devices;
  - `/voice start` records with the real system microphone and `/voice stop` stops, transcribes and reports no speech for a silent capture;
- `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` were each exercised in the TUI; `/model` opens a searchable list of about 600 models.\n- 75 OCX tests, 6 CLI/TUI command tests and the TUI plugin/keymap tests pass in the applied tree.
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
