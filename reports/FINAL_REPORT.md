# OCX final session report

Date: 2026-11-25
OCX version: `0.1.0`
Upstream: OpenCode `v2.4.1`, commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`
Build commit: `9ea613f`
Source tag: `ocx-v0.1.0`
Installed host build: `9ea613f`
Host: Windows 11 x64, Intel i5-8350U (4 cores / 8 threads, no GPU), Bun `1.4.4`, Node `v24.14.1`

## Executive summary

This session took OCX from a development fork to a standalone, signed `0.1.0` engineering release and then rebuilt the local voice pipeline around correctness, technical vocabulary and word completeness.

What is real today:

- The standalone overlay repository builds, packages, signs and installs on Windows x64.
- 112 OCX tests, 6 CLI/TUI tests, 5 targeted TUI plugin/keymap tests and both package typechecks pass.
- Real-project `ocx verify` passes 2/2 checks with 112 tests.
- Real spoken dictation through the TUI inserts the exact transcript into the composer.
- Long recordings keep all segments; a 34-second sample produced WER 0.
- A 36.7-second technical sample transcribes in 7.4 s with `base` + `fast` (WER 0.062, RTF 0.20).
- Technical English with a project prompt is exact in the tested sentence.
- Technical terms spoken in Arabic, Persian, Urdu, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana or Hangul are rewritten to Latin script, with custom maps for anything else.
- Ambient/room noise no longer becomes inserted hallucinated text.
- Six target artifacts are built and signed with an Ed25519 checksum signature.

What is not real today:

- Native macOS/Linux/ARM execution has not happened.
- GitHub Actions has never run.
- There is no public signed update channel.
- There is no external human security/license audit.
- There is no OS-level sandbox backend.
- Arabic and Algerian Arabic are not production-grade.
- Byte-for-byte reproducibility is not proven.
- The full monorepo index still did not finish within 30 minutes.

This is a working `0.1.0` engineering release. It is **not** v1.0.0 and not a claim of production readiness.

## What was delivered

### Standalone repository

- Separate overlay repository, not a hand-edited upstream checkout.
- Upstream pinned in `upstream.lock`.
- Eight reviewable patches under `patches/`.
- OCX source under `overlay/`.
- Separation and repository checks in `scripts/verify-separation.ts` and `scripts/verify-repo.ts`.
- Build, package, release verification, installers and uninstallers.
- CI and release workflow definitions.
- Ownership, governance, contribution, security, compatibility and release documentation.

### Product surface

- `ocx` identity, native OpenCode passthrough and the `native` escape hatch.
- Isolated config, data, state, cache and temporary paths.
- `doctor`, `version`, `update`, `upstream`, `voice`, `index`, `memory`, `security`, `verify`, `model`, `eval`, `config` and `native`.
- Local index with FTS, symbols, imports, references, impact and explain.
- Project-scoped memory with export/import, expiry and secret rejection.
- Secret scanning, dependency/OSV inventory, policy profile, audit log, server/sandbox inspection and audit reports.
- Verification gate with changed/staged modes, security integration and JSON/Markdown reports.
- Model recommendations, benchmarks and an evaluation harness.
- TUI slash commands: `/voice`, `/ocx`, `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/model`, `/config`, `/upstream`.
- Searchable `/model` list instead of raw command help.

### Voice intelligence

- Explicit start/stop, microphone selection, arbitrary Whisper language codes and persisted preferences.
- Live 16-bar microphone meter, elapsed time, microphone/language label and clickable **■ Stop**.
- Editable transcript review and explicit insertion; nothing is submitted automatically.
- Retry/discard for failed transcriptions.
- Model picker and experimental Arabic model option.
- Microphone diagnosis with peak/RMS/clipping/silence and optional retained audio.
- WAV preprocessing with DC-offset removal and clipping/silence reporting.
- Opt-in gain normalisation, capped at +6 dB; off by default to avoid amplifying room noise.
- Pinned Silero VAD with SHA-256 verification; opt-in for long/noisy recordings.
- whisper.cpp JSON output parsing for all long-recording segments.
- Project-index vocabulary prompt, with a bounded repository fallback when no index exists.
- Prompt scope: project terms for English/French, custom terms only for Arabic.
- Custom terminology via `voice.vocabulary`.
- Multi-script technical loanword normalisation: English terms returned in Arabic/Persian/Urdu script, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana or Hangul are rewritten to Latin script before review.
- `voice.transliterations` custom map for any other language or spelling.
- `voice.decode` fast/balanced/accurate profiles; `fast` skips temperature-fallback retries on difficult audio.
- Developer-term normalisation with URL/path/function protection.
- Non-speech tags and parenthesised sound labels removed before review.
- Continuous speech earlier than the 30-second no-speech threshold is no longer truncated.

### Release engineering

- Six cross-target artifacts.
- `SHA256SUMS`, `release-manifest.json`, `sbom.cdx.json`.
- Ed25519 `SHA256SUMS.sig` over the checksum file.
- Project-local release key; private key not committed.
- Signed local HTTPS update manifest accepted with `signatureVerified: true`.
- Windows PowerShell installer/uninstaller verified.
- Unix installer logic exercised under Git Bash only.

## Final measured results

### Voice benchmark

Six-sample synthetic suite: English/French clean and technical, French mixed, Arabic Piper. SAPI/Piper audio is synthetic, not a natural-speech accuracy claim.

| Configuration | WER | CER | Identifier accuracy | Latency | Audio | RTF |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| base, no prompt | 0.336 | 0.175 | 0.444 | 18.3 s | 45.5 s | 0.40 |
| small, no prompt | 0.277 | 0.129 | 0.500 | 61.0 s | 45.5 s | 1.34 |
| base, project prompt | **0.153** | **0.061** | **0.722** | 17.0 s | 45.5 s | 0.37 |
| base, project prompt, fast | **0.158** | **0.071** | **0.722** | 20.0 s | 45.5 s | 0.44 |
| small, project prompt | **0.103** | **0.046** | **0.833** | 62.1 s | 45.5 s | 1.36 |

`fast` was within run-to-run noise on the six short samples, where model load dominates. On the 36.7-second technical sample it reduced latency from 14.3 s at `balanced` to 7.4 s, with WER `0.062`, CER `0.005` and RTF `0.20`.

Per-sample with prompt:

| Sample | Base WER | Base identifiers | Small WER | Small identifiers |
| --- | ---: | ---: | ---: | ---: |
| English clean | 0.000 | 1.000 | 0.000 | 1.000 |
| French clean | 0.071 | 1.000 | 0.000 | 1.000 |
| English technical | 0.000 | 1.000 | 0.000 | 1.000 |
| French technical | 0.067 | 0.667 | 0.000 | 1.000 |
| French mixed | 0.143 | 0.667 | 0.071 | 1.000 |
| Arabic Piper | 0.636 | 0.000 | 0.545 | 0.000 |

### Word-completeness work

- VAD always on caused real word loss on a clean short sample: base WER `0.300` with VAD versus `0.000` without. VAD is now **off by default**; it remains opt-in with conservative segmentation.
- Aggressive 8x gain turned room noise into hallucinated text such as `[Music]`, `(audience applauding)` and `Thank you for watching!`. Gain is now off by default and capped at 2x when enabled.
- Low-level room noise is skipped before inference; a two-second ambient recording returns an empty transcript.
- A 34-second repeated-speech sample produced all five segments with WER 0.
- With VAD enabled it took 9.2 s; without VAD it took 10.4 s.
- A 36.7-second technical sample at `base` + `fast` took 7.4 s (WER 0.062, RTF 0.20) versus 14.3 s at `balanced`.
- A fast 18-second technical sample produced 57/57 words; the noisy version produced 56/56, WER 0.017.
- A French-accented English sample lost technical terms without a prompt. With a prompt containing the project terms, it recovered `src/auth/login.ts`, `validateUser`, `git checkout`, `PostgreSQL` and `TypeScript`; it misheard `file` as `filter` on that accented sample. The non-accented English technical sample with the project prompt was exact:

```text
Open the file src/auth/login.ts and call validateUser before running git checkout.
```

### Arabic

- Base WER `0.636`, small WER `0.545` on the synthetic Piper MSA sample.
- Experimental Apache-2.0 Arabic dialectal fine-tune (`arabic-dialectal`, 574 MB) scored WER `0.727` on the same sample, worse than base.
- The experimental model is offered for evaluation on dialectal speech, not as a measured MSA improvement.
- Human-verified Algerian/Arabic natural speech is still required.

## Tests and verification

| Check | Result |
| --- | --- |
| OCX tests | 112 pass, 0 fail, 33 files, 854 expectations |
| CLI contract/TUI tests | 6 pass, 0 fail, 56 expectations |
| Targeted TUI plugin/keymap tests | 5 pass |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| `bun run check` | pass |
| Real-project `ocx verify` | 2/2 checks pass, 112 tests |
| Fuzz suite | 4 tests, 2,000 deterministic cases, pass |
| TUI spoken dictation | exact transcript inserted into composer |
| Clickable Stop | real SGR mouse click stopped recording and opened dialog |
| Long recording | 34 s, 5 segments, WER 0 |
| Fast/noisy English | WER 0.017, all words present |
| Mixed-script terms | 7 tests; Arabic, Persian, Urdu, Cyrillic, Greek, Devanagari and custom maps; ordinary prose unchanged |
| Ambient noise | empty transcript, no insertion |
| Gitleaks `8.21.2` | 0 leaks in `overlay/` and `scripts/` |
| Semgrep `1.187.0` | 0 findings with `p/typescript` |
| Trivy `0.76.2` | 35 findings: 15 high, 17 medium, 3 low, 0 critical, triaged |
| OSV | 59 findings, 0 critical, triaged |
| Signed artifacts | 6 checksums + Ed25519 signature verified |
| Local HTTPS update check | `signatureVerified: true` |
| PowerShell installer/uninstaller | pass |
| Fresh clone build with local upstream mirror | pass |
| `actionlint` | both workflows pass |

### Known failing or environment-sensitive tests

- Upstream CLI suite: 416 pass, 20 skip, 5 fail, 1 error on this host.
- Full TUI suite: 8 environment-sensitive failures.
- These are askpass/service/PTY/path-sensitive, not waived. They require clean-runner resolution or explicit documentation before v1.0.0.

## Artifacts

Built from build commit `9ea613f` with Bun `1.4.4`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,339,712 | `ee073abb17e25ad760131b51cd1957db687f010d2151a6c852dc2faf0bfe4f3d` |
| win32-arm64 | 229,552,128 | `f2c2fffa34ba8bbbf3c8cf90ad836d86971eeeabc00467187c9baafae692afa5` |
| darwin-arm64 | 215,196,002 | `20984c6c0d4a885c132649c350ada05cf27cc1709a3dcba20a47c2eac772a92a` |
| darwin-x64 | 215,641,568 | `c7ec214d7959bdb7925eccd311521e2e3a08ecad6aa8ccd2abdd0a3b0368c21e` |
| linux-x64 | 249,137,328 | `8d976c7c2ec0001fa5677ce2417cd3a168d9c0cd97b7e55cba6c848e015bcb1f` |
| linux-arm64 | 243,518,456 | `1c4c813f9b27471cde3b740e46ef1fe5c0778a76ca7c4b0a3394e5ec51eae6db` |

`artifacts/` also contains `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`.

## Remaining work

### Blocked by this host

1. Native cross-platform execution. WSL, Docker, Podman, macOS and ARM hardware are unavailable.
2. GitHub Actions. No remote or credentials are configured.
3. External human security/license audit.
4. Publicly trusted signing identity and public update channel.
5. OS-level sandbox backend.

### Still open technically

1. Arabic/Algerian natural-speech accuracy and a human-verified corpus.
2. Upstream CLI/TUI environment failures on clean runners.
3. Byte-for-byte reproducibility or a documented non-reproducibility policy.
4. Full monorepo index completion and large-repository performance.
5. `ocx integrate status|install|uninstall` remains deferred.
6. Auto-fix against a fixable fixture, forced TUI retry failure, interrupted download, disk-full and peak-memory tests.
7. Publication: the tag and build are local only.

## How to reproduce the verified path

```text
bun run upstream
bun run apply
bun run --cwd upstream/packages/ocx typecheck
bun test --cwd upstream/packages/ocx
bun run --cwd upstream/packages/cli typecheck
bun test --cwd upstream/packages/cli test/ocx-tui.test.ts test/ocx-contract.test.ts
bun run check
bun run build --all
bun run package
```

## Honest conclusion

OCX is now a credible Windows x64 `0.1.0` engineering release with a demonstrably better local voice pipeline, signed artifacts and a clear audit trail. The final voice work specifically removed word-loss paths: VAD is opt-in, gain is opt-in, room noise is skipped, long transcripts keep all segments, and technical prompts work without an index.

It is not v1.0.0. The plan's Phase 7 gate still requires native cross-platform execution, real CI, public trusted distribution, an external audit, sandbox evidence, Arabic natural-speech validation, upstream failure closure and reproducibility. No test, scanner or fuzz run proves the absence of defects.
