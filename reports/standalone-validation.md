# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- The repository has no remote; a downloader must add their own origin.
- The host binary was built before the final tooling/docs commit; the binary code is the same and embeds `16648bc`.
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

Built from this repository's `16648bc` overlay tree with build commit `16648bc` and Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | --- | --- |
| win32-x64 | 252,143,104 | `cd80f38f1ef7fbca3644493b2a02aa80feb1c4ddb4b8bb556d91a3fa28c2f85d` |
| win32-arm64 | 229,351,936 | `93110b5d07b632c4261c74e9427bed3c9633844a091cf7e1e133bf2d26082823` |
| darwin-arm64 | 214,997,858 | `22637c3039e870a9e0a736319f87c6e8717f6333119fe28f31d2273078d004dc` |
| darwin-x64 | 215,444,960 | `ff5bc6d82b46e5f82ddba3e9ba59d3c3765f648e0901dec14f7182b624dc0d1d` |
| linux-x64 | 248,936,624 | `4ba888e540930d630c3e33f792648f8d02cc740e35e866c3c702875de6fd4b1b` |
| linux-arm64 | 243,256,312 | `413f7e4310ccc12f464906732189fd1d0203ff53f38d02b145c5b446dc3ebe97` |

`artifacts/` contains the six target directories plus `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json`. The unsigned package verification passed; no official signing key is configured.

A rebuild of the same host source and commit produced a different binary hash, so byte-for-byte reproducibility is **not yet verified**. Treat each published artifact as the exact tested artifact, not as a deterministic rebuild of another one.

## Host checks

- `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `16648bc`.
- TUI PTY smoke against the standalone artifact:
  - `/voice` appears in slash completion and opens the full voice menu;
  - `/voice status` runs the child command and displays its result;
  - `/ocx` appears in slash completion and opens its help.
- `bun run verify:separation`: pass.
- `actionlint` on both workflows: pass.
- Build and package completed with `bun install --frozen-lockfile --os=* --cpu=* --libc=*` so cross-target native optional dependencies are present.

## Not verified in this standalone repo

- Executing the five non-host artifacts on their target operating systems.
- Running GitHub Actions.
- An external human security/license audit.
- An official signed update channel.
- Real TUI microphone dictation with a local engine; the development fork has that evidence in `reports/`.

The inherited `reports/` files describe the development fork's host evidence. This file describes the standalone overlay build.
