# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- OCX implementation files live under `overlay/`.
- Upstream edits are limited to `patches/` and enforced by `scripts/verify-separation.ts`.
- No remote is configured in this repository. `upstream/` is an ignored generated checkout.
- The host binary was built from source commit `c610d6e`; later commits are tests, documentation and release evidence only.

## Build performed

```text
bun run upstream       # local pinned checkout; CI clones the same commit
bun run apply          # overlay + 8 patches
bun run build --all    # six targets, host Windows x64
bun run package        # manifests, checksums, SBOM, signature
```

## Artifacts

Built from this repository's `c610d6e` overlay tree with build commit `c610d6e` and Bun 1.4.4.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,294,656 | `5e3516fa10351846a291ff0af5eecf70cce046c5b5f19177a94893f5dcd7a7bd` |
| win32-arm64 | 229,506,048 | `d4854b2587ff85791b35693fc3b54b30374cb33c0292a3a38ed3d1d1665cc9f9` |
| darwin-arm64 | 215,146,466 | `cf01a9c986491cff6c3e04f7557787ecf79223979fac697545ecddad41584318` |
| darwin-x64 | 215,592,416 | `b25dfdc5369f9d50bfd664c9a47ff3b345e4fa303d987562ba6fdd08f44c7cb3` |
| linux-x64 | 249,088,176 | `6a06c482acd1791868ec2737755ae559d12408cfc6fa6e975a74b446d2eaf67c` |
| linux-arm64 | 243,452,920 | `f2e1dd84f3179d13042e2313b781c1f9a14601504fe4a47988a2064e84e861ae` |

`artifacts/` contains the six target directories plus `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`.

The package verifier reported:

```text
verified 6 artifact(s) and the checksum signature
```

The Ed25519 public key fingerprint is:

```text
c8:7b:14:e0:a0:4e:2d:5b:fa:29:8f:5b:1d:89:ce:9c:0e:8b:2e:74:24:ce:b5:53:de:99:4e:f3:ec:73:5e:3b
```

The private key is not committed. See `docs/release-signing.md`.

## Host checks

- `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `c610d6e`.
- TUI PTY smoke against the standalone artifact:
  - `/voice` appears in slash completion and opens the full menu with Start recording, Choose microphone and Choose language;
  - language selection opens a scrollable list including German (de) and an "Other language code" option; microphone selection lists the detected devices;
  - `/voice start` records with the real system microphone, shows a live 16-bar REC waveform, elapsed timer, microphone label and clickable **■ Stop** button;
  - a real SGR mouse click on **■ Stop** changed the footer to "Stopping and transcribing locally…" and opened the editable Voice transcript dialog;
  - a real spoken-dictation run played the six-second `test-en.wav` sample through the speakers, recorded it with the Realtek microphone array, transcribed it, opened the editable dialog and inserted the exact text into the composer: `Hello World. This is a local transcription test for OCX.`
  - the voice benchmark with a project prompt scored base WER `0.153`, CER `0.061`, identifier accuracy `0.722`; small scored WER `0.103`, CER `0.046`, identifier accuracy `0.833`.
  - a 34-second recording transcribed all five segments with WER 0; VAD enabled took 9.2 s versus 10.4 s without.
  - an index-derived project prompt produced the exact English technical transcript with `src/auth/login.ts` and `validateUser`.
- `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` were each exercised in the TUI; `/model` opens a searchable list of about 600 models.
- 105 OCX tests across 32 files, 6 CLI/TUI command tests and the TUI plugin/keymap tests pass in the applied tree.
- The fuzz suite runs 4 tests over 2,000 deterministic random cases covering WAV, JSONC, update manifests and language codes; all pass.
- `ocx verify --yes --format json` on a real OCX package copy outside git: 2/2 checks passed, 0 failed; typecheck passed and 105 tests passed across 32 files.
- Index benchmarks on real source copies: 71 files in 312 ms, 305 files in 5,899 ms, 1,050 files in 41,333 ms.
- Gitleaks `8.21.2` found 0 leaks in `overlay/` and `scripts/`; Semgrep `1.187.0` with `p/typescript` found 0 findings in the OCX source; Trivy `0.76.2` reported 35 lockfile findings (15 high, 17 medium, 3 low, 0 critical), all in `undici`/`sharp` entries already triaged as non-shipped or development/site tooling.
- A signed local HTTPS update manifest was accepted by `ocx update --check --json` with `signatureVerified: true`.
- `bun run verify:separation` and `bun run verify:repo`: pass.
- A fresh clone of this repository was built with `OCX_UPSTREAM_SOURCE` pointing at a local mirror; the clone contained no ignored OCX source and produced a working host binary.
- `actionlint` on both workflows: pass.
- Build and package completed with `bun install --frozen-lockfile --os=* --cpu=* --libc=*` so cross-target native optional dependencies are present.

## Not verified in this standalone repo

- Executing the five non-host artifacts on their target operating systems.
- Running GitHub Actions.
- An external human security/license audit.
- A publicly trusted signing identity and update channel.
- Cross-platform microphone capture, Unix installer execution and updater rollback.
- An OS-level sandbox backend.
- Byte-for-byte reproducible builds.
- Completion of a full monorepo index within 30 minutes.
- A human-verified natural-speech Arabic/Algerian/mixed corpus; the current Arabic result uses a synthetic Piper sample and is not production-grade.

The inherited `reports/` files describe the development fork's host evidence and audit history. This file and `reports/session-final-report.md` describe the current standalone build.
