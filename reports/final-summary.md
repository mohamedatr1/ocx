> This report records the development-fork build. For the standalone overlay build, see `reports/standalone-validation.md`.

# Final engineering summary — OCX 0.1.0

## Identity

| Field | Value |
| --- | --- |
| OCX version | `0.1.0` |
| Upstream | OpenCode `v2.4.1` |
| Upstream commit | `6f0514052a3c859894ad01bb14cc14dda1e44b96` |
| License | MIT (upstream notices retained) |
| Build host | Windows x64, Bun `1.4.4`, Node `v24.14.1` |
| Build artifact | `packages/cli/dist-ocx/ocx-windows-x64/bin/ocx.exe` |
| Artifact size | 252,143,104 bytes |
| Artifact SHA-256 | `57dc461a4895347b88f4315dfc75c7be2e1f8fbdfc541dc700922efc3903b9f7` |
| Build commit | `0534768` |
| Post-build commits | installer hardening and documentation only; they do not change the binary |
| Cross artifacts | win32-arm64, darwin-arm64, darwin-x64, linux-x64, linux-arm64 (built, not executed) |

## What was delivered

- Pinned upstream source acquisition and `upstream.lock`.
- `ocx` command identity, native passthrough, native escape hatch and documented `update` collision policy.
- OCX-owned config/data/state/cache paths and JSONC config.
- Local project index with incremental updates, FTS5, symbols, imports, references, dependencies, impact and explain.
- Opt-in project memory with FTS5, categories, provenance, export/import, deletion, expiry and secret rejection.
- Security tooling: secret scanning with redaction/allowlist, dependency inventory and optional OSV, optional conservative policy profile, audit log, server/sandbox inspection, security audit/report.
- Verification gate with ecosystem detection, argv execution, timeouts, changed/staged modes, security integration and JSON/Markdown evidence.
- Model recommendations from live metadata and recorded benchmarks; benchmark and evaluation harnesses executed against a free model.
- Evaluation harness with deterministic tasks and temporary workspaces (not OS-isolated).
- Local voice pipeline: verified whisper.cpp engine/model downloads, WAV conversion, platform capture, exact English/French transcripts, an Arabic sample with expected model errors, code-aware suggestions, optional Piper output, cleanup.
- TUI `/voice` start/stop recording, microphone selection, arbitrary Whisper language selection, editable transcript preview and focused-composer insertion; `/model` searchable model list; `/ocx` plus `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` slash shortcuts. All commands were exercised in the built binary.
- Verified updater staging, Windows activation and rollback against a local HTTPS channel with checksum verification; the packaging script now emits `update-manifest.json` when `OCX_RELEASE_BASE_URL` is set.
- Packaging: `build:ocx`, SHA-256 sums, release manifest, CycloneDX SBOM, six cross-built target artifacts, installers/uninstallers, CI/release workflows.
- Documentation set and threat model.

## What was tested

- 75 OCX tests across 22 files: pass on the build host.
- 6 CLI tests (contract + OCX TUI command registration): pass.
- `packages/ocx` typecheck: pass.
- `packages/cli` and `packages/tui` typechecks: pass.
- TUI plugin/keymap tests: 5 pass; full TUI suite has 8 environment-sensitive failures on this host.
- Built binary smoke tests: version, help, index build/status/search/symbol/impact on a 3-file fixture, memory enable/remember/list/search/export/import, secret scan, security audit/report, verify (including `--security`), profile install/uninstall, doctor/full, native escape, model list/recommend (603 live models), benchmark (free model: 1/1, 5757 ms), evaluation (`typescript-add`: pass, 114 s), voice setup/transcribe/dictate/clean, update stage/activate/rollback, PowerShell installer/uninstall, package script with hash/SBOM. A full repository index build did not complete in 30 minutes.
- Real voice evidence: English and French exact transcripts with base; Arabic transcript via Piper sample (with expected model errors); 2 microphone devices listed; 4–5 s capture transcribed and cleaned.
- Live update evidence: local HTTPS unsigned manifest 9.9.9, SHA-256 stage, Windows scheduled swap replaced the test executable, rollback restored it. The generated signed `update-manifest.json` was accepted by `ocx update --check` with `signatureVerified: true`; the same unsigned manifest was rejected when a verification key was configured.
- Six target artifacts built and hashed: win32-x64/arm64, darwin-arm64/x64, linux-x64/arm64. NativeArch verification passed for each; only win32-x64 was executed.
- Packaging: six artifacts, `SHA256SUMS`, `release-manifest.json`, `update-manifest.json` and `sbom.cdx.json`; sums and signature verified with `script/ocx-verify-release.ts` using a local test Ed25519 key (official release key not configured). Actionlint validated both workflows; Unix installer logic ran under Git Bash.
- Upstream baseline lint after a documented Windows path fix: pass.
- Upstream root typecheck: **37/37 tasks pass** when the `packages/app` declaration link is materialized for verification; without symlink privilege that one app file fails. The committed tree keeps upstream symlink modes.
- Upstream CLI suite: 416 pass, 20 skip, 5 fail, 1 error on this host (environment-sensitive).

## What was not verified

- Cross-target artifact execution (win32-arm64, darwin-arm64/x64, linux-x64/arm64 were built but not run); native Unix installer execution.
- Large-repository index performance is not benchmarked; a repository-wide index build ran for over 30 minutes on this host and was stopped. It is reported as a limitation, not a passing benchmark.
- OS-level sandbox verification.
- An external human security/license audit and signed release publication with an official key. Independent read-only agent reviews of the security-sensitive paths and release claims were completed and their confirmed findings were fixed.

## Honest conclusion

This is a working 0.1.0 engineering release with tested local services and reproducible packaging. It is not a claim that every acceptance criterion in the plan is complete. The unverified items above must be closed on their target platforms before advertising v1.0.0 or cross-platform production support. No scanner or test run proves the absence of vulnerabilities.
