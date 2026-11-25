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
| Voice setup download | implemented + verified | real engine + model download, SHA-256, extraction, idempotency |
| Mic capture/transcription | implemented + verified | real microphone capture; English/French exact; Arabic via sample with expected model errors |
| TUI `/voice` | implemented + verified | start/stop, microphone/language lists, live meter, clickable Stop, editable insertion, real spoken dictation |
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
| Verification gate | implemented + verified | fixture and real-project copy; 2/2 checks, 81 tests |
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
| CI/release workflows | defined, not run | actionlint only; not executed on GitHub |
| Cross-platform execution | partial | six artifacts built and architecture-verified; only Windows x64 executed |
| OS-level sandbox | not implemented | capability reporting only; no verified isolation backend |
| `ocx integrate` | not implemented | deferred; standalone architecture does not modify an existing OpenCode config |
| `ocx voice config` | not implemented | `voice setup`, `voice status` and `ocx config` cover configuration |
| Byte-for-byte reproducibility | not verified | rebuild produced a different hash |
