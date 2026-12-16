> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Feature completion matrix

Status vocabulary: **implemented + verified**, **implemented, not fully verified**, **partial**, **not implemented**.

| Feature | Status | Evidence / limitation |
| --- | --- | --- |
| Upstream acquisition and lock | implemented + verified | tag/commit, tarball hash, `upstream.lock` |
| OCX identity and native command preservation | implemented + verified | build + contract test + native escape hatch |
| `update` collision policy | implemented + verified | contract test; `ocx native update --help` |
| OCX config/storage isolation | implemented + verified | path/config tests; doctor |
| Diagnostics (`doctor`) | implemented + verified | unit test + full CLI run |
| Upstream status/check/changelog | implemented, not fully verified | status + live `ls-remote` check; changelog not exercised end to end |
| Voice WAV/convert/model manifest | implemented + verified | unit tests |
| Voice setup download | implemented + verified | real engine + speech model + Silero VAD download, SHA-256, extraction, idempotency |
| Audio preprocessing | implemented + verified | DC offset, capped gain, clipping/silence stats, unit tests |
| VAD | implemented + verified | pinned Silero v6.2.0, auto at 30 s+, long sample WER 0 |
| Voice profiles | implemented + verified | lightweight/balanced/high_accuracy/custom, hardware recommendation, CLI + tests |
| Project vocabulary prompt | implemented + verified | index-derived local prompt; exact English technical transcript in end-to-end test |
| Mixed Arabic/English normalization | implemented + verified | known technical loanwords rewritten to Latin script; ordinary Arabic untouched |
| Voice benchmark | implemented + verified | WER/CER/identifier/latency, base vs small results recorded |
| Long recordings | implemented + verified | JSON multi-segment parsing; 34 s sample, all five segments, WER 0 |
| Mic capture/transcription | implemented + verified | real microphone capture; English/French exact; Arabic via sample with expected model errors |
| TUI `/voice` | implemented + verified | start/stop, microphone/model/language lists, live meter, clickable Stop, retry/discard, real spoken dictation |
| Code-aware suggestions | implemented + verified | unit test |
| Piper TTS | implemented + verified | local Piper Arabic voice produced WAV in the development fork; not re-run in the standalone build |
| Project index | implemented + verified | fixture + 71/305/1,050-file real-source benchmarks |
| Index large-repo completion | partial | 1,050 files in 41 s; full monorepo did not complete within 30 minutes |
| Memory | implemented + verified | CRUD/search/isolation/export/import tests + CLI |
| Secret scanning/redaction | implemented + verified | unit tests + repository/fixture scans; Gitleaks 0 findings |
| Dependency inventory/OSV | implemented + verified | live OSV scan, 2,058 packages, 59 findings, 0 critical; triage recorded |
| Trivy lockfile scan | implemented + verified | 35 findings (15 high, 17 medium, 3 low, 0 critical), triaged as non-shipped/dev/site tooling |
| Semgrep TypeScript scan | implemented + verified | 0 findings on OCX source with `p/typescript` |
| Fuzz testing | implemented + verified | 4 deterministic tests, 2,000 cases, all pass |
| Policy profile | implemented + verified | fake-config install/uninstall tests + CLI |
| Audit log | implemented + verified | unit test + CLI |
| Server/sandbox inspection | implemented, not fully verified | static run; no OS isolation backend on this host |
| Security audit/report | implemented + verified | fixture audit/report |
| Verification gate | implemented + verified | fixture and real-project copy; 2/2 checks, 121 tests |
| Auto-fix | implemented, not fully verified | not run against a fixable fixture |
| Model list/recommend | implemented + verified | live 603-model list, metadata-backed recommendation |
| Model benchmark | implemented + verified | free model, 1/1 success, tokens/cost parsing |
| Evaluation harness | implemented + verified | real `typescript-add` run passed; fake-agent integration test |
| Packaging/SHA/SBOM | implemented + verified | six artifacts, SBOM, checksums |
| Release signing | implemented + verified | Ed25519 `SHA256SUMS.sig`, 6 artifacts verified |
| Update manifest/signature check | implemented + verified | signed local HTTPS manifest, `signatureVerified: true` |
| Public update channel | not implemented | no public channel or trusted identity |
| Installer/uninstaller (Windows PowerShell) | implemented + verified | local binary install/uninstall |
| Installer (Unix) | implemented, not fully verified | logic run under Git Bash; not run on native Unix |
| Update staging/activation/rollback | implemented + verified in development fork | Windows local HTTPS stage/swap/rollback; not re-run in standalone |
| CI/release workflows | CI green; release assets published | `ocx-ci` passes on Linux x64/ARM64, Windows x64/ARM64 and macOS Intel/ARM64; `1.0.0-rc.1` signed assets are published manually |
| Cross-platform execution | verified on six native runners | Linux x64/ARM64, Windows x64/ARM64, macOS Intel/ARM64 host builds and tests pass |
| OS-level sandbox | not implemented | capability reporting only; no verified isolation backend |
| `ocx integrate` | not implemented | deferred; standalone architecture does not modify an existing OpenCode config |
| `ocx voice config` | implemented + verified | effective voice config, hardware recommendation, VAD/profile/model state |
| TUI prompt completion — word | implemented + verified locally | 56 predictor tests; TUI acceptance test; PTY smoke `impl` → `implement` |
| TUI prompt completion — next word | implemented + verified locally | bundled phrase prior + learned n-grams; `I want ` → `to`, chained `impl` → `implement` in TUI test |
| TUI prompt completion — next move | implemented + verified locally | context tests for offers/tests/edits/errors; end-to-end TUI test after `session.execution.succeeded` |
| Prompt-completion commands/diagnostics | implemented + verified locally | `/complete`, on/off, shell mode, clear, clear casing, status; plugin registration test |
| Prompt-completion performance | improved, not benchmarked cross-platform | composer lookup cached per editor; startup sync limited; predictor rebuild debounced; local micro-benchmark sub-ms average |
| Prompt-completion release artifacts | not rebuilt | host x64 rebuilt and verified; six-target artifacts, checksums, signature, manifest and SBOM still describe `52855ba` |
| Byte-for-byte reproducibility | not verified | rebuild produced a different hash |
