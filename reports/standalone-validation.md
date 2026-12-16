> **Historical record — OCX 0.1.0 evidence (not current 1.0.0 results).** This file records the base 0.1.0 engineering release; current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Standalone validation

This repository separates OCX from upstream OpenCode:

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`) in `upstream.lock`.
- OCX implementation files live under `overlay/`.
- Upstream edits are limited to `patches/` and enforced by `scripts/verify-separation.ts`.
- The release repository is `https://github.com/mohamedatr1/ocx`; `upstream/` is an ignored generated checkout.
- The base release host binary was built from source commit `52855ba`. The prompt-completion source is committed at `0ee5720` (feature in `37da2fb`); the final host binary was rebuilt from `0ee5720` and staged as `install/bin/ocx-next.exe`. Local `main` includes later tests/docs commits; the base CI-green commit is `1ff072a`.

## Build performed

```text
bun run upstream       # local pinned checkout; CI clones the same commit
bun run apply          # overlay + 8 patches
bun run build --all    # six targets, host Windows x64
bun run package        # manifests, checksums, SBOM, signature
```

## Artifacts

### Prompt-completion host rebuild

Built from source commit `0ee5720` with Bun 1.4.5.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,995,584 | `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3` |

The installed launcher copy `install/bin/ocx-next.exe` has the same hash and reports build `0ee5720`. The running pre-update TUI keeps `install/bin/ocx.exe` (build `52855ba`) locked until it exits; the launcher then updates it.

### Base `0.1.0` release build

This table is the prior `52855ba` build. It does not include prompt completion. `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json` and `sbom.cdx.json` still describe this base build and must be regenerated before publication.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,357,120 | `ba5ee983abd8eb39b313cf4fc68de2b8e106f1ce1499a981996a668cb77503d3` |
| win32-arm64 | 229,571,072 | `fc73f6b9efafd900f60696f6859aa18cb4ad18a370b6ecdfc4fb0ee79408c00c` |
| darwin-arm64 | 215,196,002 | `9e742398e400fdf04775ea21e0fc841bd1016e7fa9abcddfb6377a83791383c9` |
| darwin-x64 | 215,657,952 | `ab70ebf74f0137374f860629eeaf243dcd27bc9036f43968887d31482f2148f9` |
| linux-x64 | 249,153,712 | `89bf19083bd1a782d6c1df6e558c8cdc133a7c904b8803e49d1ee7faaa38486a` |
| linux-arm64 | 243,518,456 | `f02e7f1d2a6c538ce68ce7929c19685b8648520bf1afc0096dd4a2e7d5b50775` |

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

- Final `ocx-windows-x64/bin/ocx.exe version --json`: OCX `0.1.0`, upstream `2.4.1`, build `0ee5720`.
- The voice/TUI PTY evidence below was captured against the base `52855ba` artifact; prompt completion is covered by the applied-tree TUI tests and the final build's version check.
  - `/voice` appears in slash completion and opens the full menu with Start recording, Choose microphone and Choose language;
  - language selection opens a scrollable list including German (de) and an "Other language code" option; microphone selection lists the detected devices;
  - `/voice start` records with the real system microphone, shows a live 16-bar REC waveform, elapsed timer, microphone label and clickable **■ Stop** button;
  - a real SGR mouse click on **■ Stop** changed the footer to "Stopping and transcribing locally…" and opened the editable Voice transcript dialog;
  - a real spoken-dictation run played the six-second `test-en.wav` sample through the speakers, recorded it with the Realtek microphone array, transcribed it, opened the editable dialog and inserted the exact text into the composer: `Hello World. This is a local transcription test for OCX.`
  - the voice benchmark with a project prompt scored base WER `0.153`, CER `0.061`, identifier accuracy `0.722`; small scored WER `0.103`, CER `0.046`, identifier accuracy `0.833`.
  - base with `fast` decode scored WER `0.158`, identifier accuracy `0.722`, RTF `0.44`; a 36.7-second technical sample took 7.4 s versus 14.3 s at `balanced`.
  - base with `balanced` and speech-aware auto gain scored WER `0.126`, identifier accuracy `0.722`, RTF `0.72`; the 36.7-second sample scored WER `0.037`, identifiers `0.9` and 13.9 s.
  - a −30 dB quiet copy of the English technical sample was detected by Silero, boosted 36.7x (+31.3 dB), and transcribed exactly in 5.2 s; a noise-only recording returned empty text with gain 0.
  - a 30.1-second clip with 7 seconds of speech and a 23-second noise tail returned only the expected 11-word sentence, exactly; non-speech masking removed the tail.
  - the anti-hallucination guard rejects implausible words-per-second output and repeated 4-word loops; both paths are unit-tested.
  - a 34-second recording transcribed all five segments with WER 0; VAD enabled took 9.2 s versus 10.4 s without.
  - an index-derived project prompt produced the exact English technical transcript with `src/auth/login.ts` and `validateUser`.
- `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` were each exercised in the TUI; `/model` opens a searchable list of about 600 models.
- 121 OCX tests across 33 files, 6 CLI/TUI command tests, 200 CLI prompt-completion/command tests across 11 files and 3 prompt-completion TUI tests pass in the applied tree.
- Prompt completion on the host build: word completion (`impl` → `implement`), next-word chaining, contextual next-move prompts and `Tab`/`Right` acceptance are covered by the TUI tests.
- Final built-binary PTY smoke after restarting the service: `impl` painted `ement` in the muted color (`#a7a6a7` suffix vs `#626162` typed text); Tab accepted `implement!`; right arrow accepted `whatever?`; the `I want ` → `to` next-word ghost was accepted and chained to `I want to run`.
- `packages/cli` and `packages/tui` typechecks pass after the prompt-completion changes.
- Final host `bun run build` completed from `0ee5720`; artifact SHA-256 `c7c4eb9954879cd10192f159f13be858d745c2d684aae622c2e351c7e67cc1d3`. The binary's `version --json` reports OCX `0.1.0`, upstream `2.4.1`, build `0ee5720`.
- The fuzz suite runs 4 tests over 2,000 deterministic random cases covering WAV, JSONC, update manifests and language codes; all pass.
- `ocx verify --yes --format json` on a real OCX package copy outside git: 2/2 checks passed, 0 failed; typecheck passed and 121 tests passed across 33 files.
- Index benchmarks on real source copies: 71 files in 312 ms, 305 files in 5,899 ms, 1,050 files in 41,333 ms.
- Gitleaks `8.21.2` found 0 leaks in `overlay/` and `scripts/`; Semgrep `1.187.0` with `p/typescript` found 0 findings in the OCX source; Trivy `0.76.2` reported 35 lockfile findings (15 high, 17 medium, 3 low, 0 critical), all in `undici`/`sharp` entries already triaged as non-shipped or development/site tooling.
- A signed local HTTPS update manifest was accepted by `ocx update --check --json` with `signatureVerified: true`.
- `bun run verify:separation` and `bun run verify:repo`: pass.
- A fresh clone of this repository was built with `OCX_UPSTREAM_SOURCE` pointing at a local mirror; the clone contained no ignored OCX source and produced a working host binary.
- `actionlint` on both workflows: pass before the CI runner update; GitHub Actions parses and executes the current workflows.
- GitHub Actions `ocx-ci` is green on the base `1ff072a` commit for Ubuntu 24.04, Windows 2022 and macOS 15 Intel: 121 tests, CLI/TUI contract tests, full typecheck, lint, separation and security inventory. The committed prompt-completion build (`0ee5720`) has not run through CI.
- Build and package completed with `bun install --frozen-lockfile --os=* --cpu=* --libc=*` so cross-target native optional dependencies are present.

## Not verified in this standalone repo

- Executing the three ARM artifacts (win32-arm64, darwin-arm64, linux-arm64) natively. Linux x64 and macOS Intel now execute in CI; Windows x64 runs locally and in CI.
- Publishing the signed assets to a public GitHub release; the repository is private and no release assets are uploaded.
- An external human security/license audit.
- A publicly trusted signing identity and update channel.
- Cross-platform microphone capture, Unix installer execution and updater rollback.
- An OS-level sandbox backend.
- Byte-for-byte reproducible builds.
- Completion of a full monorepo index within 30 minutes.
- A clean CI run for the committed prompt-completion build (`0ee5720`).
- Rebuilding and re-signing all six prompt-completion artifacts; the current release files still describe `52855ba`.
- A human-verified natural-speech Arabic/Algerian/mixed corpus; the current Arabic result uses a synthetic Piper sample and is not production-grade.

The inherited `reports/` files describe the development fork's host evidence and audit history. This file and `reports/FINAL_REPORT.md` describe the current standalone build; `reports/session-final-report.md` is the historical build `557df4a` record.
