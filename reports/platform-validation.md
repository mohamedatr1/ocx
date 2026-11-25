# Platform validation

| Platform | Build | Smoke | Installer | Status |
| --- | --- | --- | --- | --- |
| Windows x64 | built `252,311,040` B, `557df4a` | version/help/doctor/index/memory/security/verify/voice/model/eval/update/TUI | PowerShell install/uninstall with a local binary | **validated, except OS sandbox** |
| Windows ARM64 | cross-built `229,522,944` B | not executed | not executed | **built only** |
| macOS ARM64 | cross-built `215,162,978` B | not executed | shell installer not run | **built only** |
| macOS x64 | cross-built `215,608,800` B | not executed | shell installer not run | **built only** |
| Linux x64 | cross-built `249,104,560` B | not executed | shell installer not run | **built only** |
| Linux ARM64 | cross-built `243,452,920` B | not executed | shell installer not run | **built only** |

## Windows x64 evidence

- Bun 1.4.4, Windows 11 x64.
- Real whisper.cpp v1.9.2 with `ggml-base`/`ggml-tiny`; English/French transcription evidence; Arabic with expected base-model errors.
- TUI voice: `/voice` menu, microphone and language lists, live 16-bar REC waveform, elapsed timer, microphone label and clickable `■ Stop`.
- Real TUI spoken dictation: a six-second sample played through the speakers was captured by the Realtek microphone array and transcribed as `Hello World. This is a local transcription test for OCX.`; pressing Enter inserted the exact text into the composer.
- Voice benchmark with project prompt: base WER `0.153`, CER `0.061`, identifiers `0.722`; small WER `0.103`, CER `0.046`, identifiers `0.833`.
- Long recording: 34 s, all five segments, WER 0; VAD enabled 9.2 s vs 10.4 s without.
- Project-index prompt: exact English technical transcript with `src/auth/login.ts` and `validateUser`.
- Arabic remains poor with base/small and is not claimed as production-grade.
- `/model` opens a searchable list of about 600 models; `/ocx` and all command-family slash shortcuts were exercised.
- 109 OCX tests across 33 files, 6 CLI/TUI tests and 5 targeted TUI plugin/keymap tests pass.
- Fuzz suite: 4 tests over 2,000 deterministic cases pass.
- Real-project `ocx verify` on an OCX package copy outside git: 2/2 checks pass, typecheck pass, 109 tests pass.
- Index benchmarks: 71 files/312 ms, 305 files/5,899 ms, 1,050 files/41,333 ms.
- Gitleaks: 0 leaks; Semgrep `p/typescript`: 0 findings; Trivy: 35 lockfile findings (15 high, 17 medium, 3 low, 0 critical), all in triaged non-shipped or development/site-tooling entries.
- OS-level sandbox: no supported backend; `security sandbox --verify` reports `misconfigured`/`wsl`, never `verified`.
- Secret scan: repository and fixture scans run with redaction; synthetic upstream test fixtures were the only unreviewed findings.
- Update: signed local HTTPS manifest accepted with `signatureVerified: true`; public channel not published.
- Full upstream CLI suite: 416 pass, 20 skip, 5 fail, 1 error on this host; full TUI suite has 8 environment-sensitive failures.

## Cross-target validation

`NativeArch.verify` checked PE/ELF/Mach-O architecture during each build. The five cross-target binaries were not executed. WSL, Docker and Podman are unavailable on this host, so Linux execution could not be performed here. Native CI on target runners is still required.
