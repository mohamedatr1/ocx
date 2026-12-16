> **Historical record — OCX 0.1.0 (121 tests on build `52855ba`, 2026-11-26).** These are not current 1.0.0 test results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Test results

Current standalone build: OCX `0.1.0`, upstream `2.4.1`, build `52855ba`, Bun `1.4.4`, Windows 11 x64.

## Passed

| Check | Result |
| --- | --- |
| OCX tests | **121 pass, 0 fail**, 874 expectations, 33 files |
| Fuzz tests | **4 pass**, 2,000 deterministic cases, WAV/JSONC/update manifests/language codes |
| CLI contract + TUI command tests | **6 pass, 0 fail**, 56 expectations |
| TUI plugin/keymap tests | **5 pass, 0 fail** |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| `bun run check` | pass (`verify:separation` + `verify:repo`) |
| GitHub Actions `ocx-ci` | pass: Ubuntu 24.04, Windows 2022, macOS 15 Intel; lint/typecheck/separation and security inventory |
| Real-project `ocx verify` | 2/2 checks pass, typecheck pass, 121 tests pass |
| TUI spoken dictation | real sample transcribed exactly and inserted into the composer |
| Clickable Stop | real SGR mouse click stopped recording and opened the transcript dialog |
| Mixed-script terms | 7 tests; Arabic/Persian/Urdu, Cyrillic, Greek, Devanagari and custom maps; ordinary prose unchanged |
| Voice benchmark, base + prompt | WER 0.153, CER 0.061, identifiers 0.722 |
| Voice benchmark, base + prompt + fast | WER 0.158, CER 0.071, identifiers 0.722, RTF 0.44 |
| Voice benchmark, base + auto gain (final) | WER 0.126, CER 0.056, identifiers 0.722, RTF 0.72 |
| Voice benchmark, small + prompt | WER 0.103, CER 0.046, identifiers 0.833 |
| 36.7 s technical sample, base + fast | 7.4 s, WER 0.062, RTF 0.20 (14.3 s at balanced) |
| 36.7 s technical sample, base + auto gain (final) | 13.9 s, WER 0.037, identifiers 0.9, RTF 0.38 |
| Quiet speech at −30 dB | 36.7x gain (+31.3 dB), exact transcript, 5.2 s |
| Noise-only recording | empty transcript, gain 0, no hallucination |
| Speech + 23 s noise tail | only the 11-word spoken sentence returned, exactly |
| Hallucination guard | 2 tests; words-per-second and repeated 4-gram rejection |
| Device/language reporting | actual device named; webcam/virtual warning; detected language returned |
| Long recording, VAD enabled | 34 s sample, 5 segments, WER 0, 9.2 s |
| Long recording, VAD off | 34 s sample, 5 segments, WER 0, 10.4 s |
| Project-index prompt | exact English technical transcript with `src/auth/login.ts` and `validateUser` |
| Index 71-file copy | 312 ms, 1,236 symbols |
| Index 305-file copy | 5,899 ms, 8,389 symbols |
| Index 1,050-file copy | 41,333 ms, 23,280 symbols |
| Gitleaks `8.21.2` | 0 leaks in `overlay/` and `scripts/` |
| Semgrep `1.187.0` `p/typescript` | 0 findings in OCX source |
| Trivy `0.76.2` | 35 lockfile findings: 15 high, 17 medium, 3 low, 0 critical |
| OSV | 2,058 packages, 59 findings, 0 critical, triaged |
| Signed artifacts | 6 checksums + Ed25519 `SHA256SUMS.sig` verified |
| Local HTTPS update check | `signatureVerified: true` |
| PowerShell installer/uninstaller | pass |
| Fresh clone build with local upstream mirror | pass |
| `actionlint` | both workflows pass |

## Failed or environment-sensitive

| Check | Result |
| --- | --- |
| Upstream CLI suite | 416 pass, 20 skip, 5 fail, 1 error on this host |
| Full TUI suite | 8 environment-sensitive failures; targeted plugin/keymap tests pass |

The upstream failures are askpass/service/PTY/path-sensitive on this host. They are not waived; they require clean-runner resolution or explicit documentation before a v1.0.0 claim.

## Not run

- Native execution of win32-arm64, darwin-arm64 and linux-arm64. Linux x64 and macOS Intel now run in CI; Windows x64 runs locally and in CI.
- Public GitHub release publication with signed assets.
- Native Unix installer/uninstaller execution.
- Cross-platform microphone capture.
- OS-level sandbox isolation.
- External human security/license audit.
- Full monorepo index completion (stopped after more than 30 minutes).
- Byte-for-byte rebuild comparison (a rebuild produced a different hash).

## TUI spoken-dictation evidence

1. Started the built `ocx.exe` in a PTY.
2. Set language to English.
3. Started `/voice start`; the live 16-bar REC meter appeared.
4. Played the six-second `test-en.wav` sample through the default Realtek speakers while recording from the Realtek microphone array.
5. Ran `/voice stop`.
6. The editable `Voice transcript` dialog opened.
7. Pressed Enter; the composer contained:

```text
Hello World. This is a local transcription test for OCX.
```

The toast `Transcript inserted. Nothing was submitted.` was shown. This is real spoken input through the TUI, not a silent or ambient capture.

## Real-project verification evidence

A copy of `@opencode/ocx` was placed outside the git repository, dependencies were installed, and the built binary ran:

```text
ocx verify --yes --format json
```

The report recorded two checks (`typecheck`, `test`), both passed, with 121 tests and 0 failures. The machine-readable report was written outside the repository to a temporary verify directory.

## Static analysis evidence

- Gitleaks `8.21.2`: `overlay/` and `scripts/`, no git, redacted; 0 leaks.
- Semgrep `1.187.0`: `p/typescript`, OCX source; 0 findings.
- Trivy `0.76.2`: upstream lockfile vulnerability scan; 35 findings in `undici` and `sharp` entries, no critical. These are the same non-shipped/development/site-tooling areas already triaged in `vulnerability-findings.md`.
- OCX secret scanner: repository scan without an allowlist reported synthetic upstream test fixtures only; reviewed allowlist scan found 0 secrets.

No scanner proves the absence of vulnerabilities.
