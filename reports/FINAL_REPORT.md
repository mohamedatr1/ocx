# OCX final report — 1.0.0-rc.1

Date: 2026-11-26
OCX version: `1.0.0-rc.1`
Upstream: OpenCode `v2.4.1`, commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`
Release source: `2d5d37640c629b7ae8ea5e4b499bc61b82f6d8be`
Release tag: [`ocx-v1.0.0-rc.1`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0-rc.1)
Host: Windows 11 x64, Intel i5-8350U (4 cores / 8 threads, no GPU), Bun `1.4.5`, Node `v24.14.1`

## Executive summary

OCX is now a published `1.0.0-rc.1` release candidate. The candidate includes
the accumulated standalone OCX surface, the prompt-completion layer, the
Arabic/mixed-language voice upgrade, six signed platform artifacts and green CI
on six native runner targets.

This is **not** a `1.0.0` production certification. The remaining gates are a
human-verified natural Arabic/English code-switch corpus, an independent
external security/license audit, a reliable AI polish provider, and
large-project/residual-hallucination measurements. Those limits are recorded in
[RELEASE_READINESS.md](../RELEASE_READINESS.md) and in the release notes.

## Remote-control update — 2026-11-27

The Android remote console and detached companion received a production-focused
control pass:

- Correctly accepts OpenCode `204 No Content` replies for agent/model switches,
  slash-command execution, form replies and permission replies.
- Real `/preset` command execution is covered by the live integration test;
  command output is surfaced as a transcript notice.
- Agent and model pickers are separate, searchable and scroll through every
  catalog entry. A 582-model host catalog is projected and cached server-side.
- Voice dictation carries a persisted BCP-47 language choice from Android.
- `/pair` is a real in-chat command that opens QR/manual pairing. The TUI
  opens a local high-contrast HTML pairing page in the default browser; the CLI
  writes the same QR as SVG. Terminal width/font/dialog distortion cannot
  corrupt the scanned image.
- Host-wide filesystem browsing is available only with explicit operator
  consent (`filesystem=host`): every accessible disk can be browsed and a folder
  can be created. The default remains project-only.
- Sessions can be created from the Sessions screen as well as the project view.
- Automatic reconnect covers host sleep, tunnel churn and phone network handoff.
- Closing the Android app detaches its event stream but leaves the detached
  companion and host session running. A live integration assertion covers this.

Host companion was rebuilt from `bb4e668383`, is running through the OpenTunnel route, and host filesystem policy is enabled (`filesystem=host`). Final local artifacts:

| Artifact | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| Release APK | 36,626,183 | `d4410655bcc750b1d8d2cb22c7c6ca54bc6ccd42efd5229b3ae84898b28fec7c` |
| Release AAB | 24,312,780 | `2008873a1039e9d296f3d02930df12cac5380179f2f77069fb3d2339082b49d2` |

Verification for this pass: 7 backend unit tests, live integration with 40
assertions (including agent/model switching, real command execution, host
folder creation and detach), 7 Android protocol tests and 7 Robolectric
screenshot tests. The physical-device and independent-audit gates remain
open; this is not a claim of absolute production readiness.

## Release-candidate update — 2026-11-26

- Arabic transcript repair now fixes common small-model errors, split
  `إنترنت`, `OCX`, punctuation and a spurious conjunction before Latin acronyms.
- Arabic/English code-switching uses a concise bilingual prompt; a Latin-heavy
  project-path prompt was measured to degrade Arabic recognition and is no longer
  used for Arabic.
- The Arabic-script loanword dictionary now covers engineering terms such as
  `code`, `bug`, `build`, `task`, `event`, `route`, `config`, `package`,
  `module`, `interface`, `callback`, `async`, CPU/GPU, pull request and OCX.
  Arabic definite articles are dropped before Latin replacements.
- whisper.cpp full JSON is parsed for per-segment token confidence.
  Multi-word segments below `0.3` confidence are discarded; confidence is
  exposed in JSON.
- Known Arabic/English/French subtitle and subscribe boilerplate is rejected.
  Non-speech token suppression (`-sns`) and speech-aware masking remain enabled.
- The TUI shows a persistent progress panel through audio preparation, speech
  detection, transcription, cleanup and optional AI polish, with elapsed time.
- Optional AI transcript polish preserves technical tokens, rejects refusals,
  translations, notes and missing identifiers, retries once, and falls back to
  the locally cleaned transcript. It remains off in the live config because the
  current provider endpoint is not reliable.
- Prompt completion was stabilized across platforms; CI now tests the completion
  feature on all six native runners.

## Measured voice results

Synthetic 8-second Arabic sample:

```text
raw:    محباً هذا اختبار للتعروف على الكلام محلية أو سيقس يعمل دون انترنت
result: مرحباً، هذا اختبار للتعرف على الكلام محلياً. OCX يعمل دون إنترنت.
```

- Confidence: `0.72`.
- Local latency: about 4–8 seconds for 8 seconds of audio on the host, balanced
  decoding.
- `fast` decoding was faster but corrupted Arabic words, so `balanced` remains
  the configured default.
- Arabic unit tests cover repairs, the article/loanword normalizer, prompt shape
  and hallucination phrases.
- Mixed-language normalization is unit-tested; natural mixed audio is still
  missing.

Historical English/French voice evidence from the 0.1.0 engineering run remains
in the archived reports and `docs/voice/BENCHMARK_RESULTS.md`.

## Tests and verification

| Check | Result |
| --- | --- |
| OCX voice tests | 77 pass, 0 fail |
| Arabic/mixed/confidence/prompt/hallucination tests | pass |
| Prompt-completion TUI tests | 3 pass, 0 fail |
| CLI contract/TUI tests | pass in CI |
| OCX services tests | pass in CI |
| CLI/TUI typecheck | pass in CI |
| Full monorepo lint/typecheck | pass in CI |
| `bun run check` | pass; separation + repository check |
| Final host binary | `1.0.0-rc.1`, build `9d021a7efd` |
| Signed artifacts | 6 checksums + Ed25519 signature verified |
| Downloaded release metadata | signature verified from published assets |
| Upstream CLI/TUI suites | still environment-sensitive; not claimed clean |

## CI evidence

`OCX CI` is green on the release source `2d5d376`:

- `test (ubuntu-24.04)` — pass
- `test (ubuntu-24.04-arm)` — pass
- `test (windows-2022)` — pass
- `test (windows-11-arm)` — pass
- `test (macos-15-intel)` — pass
- `test (macos-15)` — pass
- `lint, typecheck and separation` — pass
- `security inventory` — pass; critical-only dependency gate with the full
  triaged OSV inventory retained

The CI workflow builds the host target, runs the OCX/CLI/TUI tests, executes
installer purge tests and performs a built-binary smoke test on each runner.

## Release artifacts

Published pre-release: [ocx-v1.0.0-rc.1](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0-rc.1)

The release has 11 assets: six `.tar.gz` platform archives, `SHA256SUMS`,
`SHA256SUMS.sig`, `release-manifest.json`, `release-signing-key.pub` and
`sbom.cdx.json`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 253,056,512 | `e75b3a92bd3cc7b78d8d21b57b251f4cd2384d6653c02ab60d1c6769e9a2310f` |
| win32-arm64 | 230,230,016 | `1f8a5b05771dcc741c61d00669be1cc8bce8fd5ce6f173388b72822c53551e62` |
| darwin-x64 | 216,346,928 | `d4a3e7de45158a58a1624426e5d4255c8d470d0ac45c7804bb65f44fc9f74a61` |
| darwin-arm64 | 215,823,618 | `f827516f729c9ab707d70413bc0a3c1490902e6310c2f6a459e8d9294d6443ec` |
| linux-x64 | 249,845,936 | `4e963eeefd0794639974db5065e7531a0705f665805d964873057d56c9666d56` |
| linux-arm64 | 244,173,816 | `f1d0e9ad2f47b764ec68ddcef12dc17416b57657eb9c0a2129b3e6abc7f10d30` |

The host binary is installed at `install/bin/ocx.exe`, SHA-256
`e75b3a92bd3cc7b78d8d21b57b251f4cd2384d6653c02ab60d1c6769e9a2310f`, and
reports OCX `1.0.0-rc.1`, upstream `2.4.1`, build `2d5d376`.

## Remaining gates for a real 1.0.0

1. Human-verified natural Arabic and Arabic/English code-switch audio corpus.
2. Independent external security and license audit.
3. A reliable, privacy-reviewed AI polish provider.
4. Large-project index and long mixed-language performance.
5. A measured residual hallucination/false-positive rate on natural speech.
6. Closure of environment-sensitive upstream CLI/TUI test failures.
7. Reproducibility evidence and a publicly trusted update channel.

The signed release is project-local; the key is not an externally audited
identity and there is no public update channel. Dependency triage is documented
in `reports/vulnerability-findings.md`; the online OSV scan reports 59 findings
(25 high, 29 medium, 5 low, 0 critical), triaged as unreachable dev/desktop/site
tooling or conditional.

## Reproduction

```text
bun run upstream
bun run apply
bun run --cwd upstream/packages/ocx typecheck
bun test --cwd upstream/packages/ocx src/voice
bun run --cwd upstream/packages/cli typecheck
bun test --cwd upstream/packages/cli test/ocx-tui.test.ts test/ocx-contract.test.ts test/ocx-complete-tui.test.ts src/ocx/complete
bun run --cwd upstream/packages/tui typecheck
bun test --cwd upstream/packages/tui test/ocx-complete.test.tsx test/ocx-complete-next.test.tsx test/ocx-complete-next-word.test.tsx
bun run check
bun run build --all --package
```

## Honest conclusion

`1.0.0-rc.1` is a real, signed, cross-platform release candidate with green CI,
native ARM coverage and materially improved Arabic/mixed-language cleanup.

It is not `1.0.0` production-ready. The natural-speech corpus and external audit
gates are not machine-generated evidence and remain open. No test, scanner or
fuzz run proves the absence of defects.
