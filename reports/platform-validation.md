> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Platform validation

| Platform | Build | Smoke | Installer | Status |
| --- | --- | --- | --- | --- |
| Windows x64 | built (252,143,104 B; `0534768`) | version/help/doctor/index/memory/security/verify/profile/native/voice/model/benchmark/eval/update | PowerShell install/uninstall with a local binary | **validated (except OS sandbox)** |
| Windows ARM64 | cross-built (229,351,424 B) | not executed | arch detection implemented; not executed | **built only** |
| macOS ARM64 | cross-built (214,997,858 B) | not executed | shell installer not run | **built only** |
| macOS x64 | cross-built (215,444,960 B) | not executed | shell installer not run | **built only** |
| Linux x64 | cross-built (248,936,624 B) | not executed | shell installer not run | **built only** |
| Linux ARM64 | cross-built (243,256,312 B) | not executed | shell installer not run | **built only** |

## Windows x64 evidence

- Bun 1.4.4, Windows 11 x64.
- Symlink privilege unavailable; app typecheck passes when the one declaration link is materialized (37/37 root tasks), fails otherwise.
- Voice: real whisper.cpp v1.9.2, `ggml-base`/`ggml-tiny`, SAPI and Piper test audio, 2 microphone devices, capture and cleanup; English/French exact, Arabic with expected base-model errors.
- Update: local HTTPS channel (self-signed CA), redirect rejection, channel matching, verified stage, WMI-scheduled swap and rollback; generated signed manifest accepted with `signatureVerified: true`; unsigned manifest rejected when a key was configured.
- Model/eval: live 603-model list, free-model benchmark (1/1, 4,618 ms; tokens parsed), real `typescript-add` evaluation passed once (114 s); a repeat hit the 180 s free-model timeout.
- OS-level sandbox: no supported backend; WSL is not usable as a Windows sandbox. `security sandbox --verify` reports `misconfigured`/`wsl`, not `verified`.
- Secret scan: 13,180 tracked files scanned with no allowlist (24 findings, all synthetic upstream test fixtures); 4,579 explicitly allowlisted files skipped and 0 findings with the reviewed local allowlist. Audit scans the full 8,608 non-allowlisted set with no truncation.
- TUI: built `ocx.exe` PTY smoke runs verified `/voice` start/stop with a real microphone, a live REC waveform, timer and clickable Stop button, language and microphone lists, `/voice status`, `/model` searchable model list, `/ocx` help and all command-family slash shortcuts. Silent captures produced "No speech detected"; spoken transcription through the TUI is not claimed.
- Tests: 77 OCX tests, 6 CLI tests (contract + TUI command registration), and 5 targeted TUI plugin/keymap tests pass.

## Cross-target validation

`NativeArch.verify` checked PE/ELF/Mach-O architecture during each build. The cross-target binaries were not executed; CI on native runners is still required.
