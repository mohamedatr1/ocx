> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Feature completion matrix

Status vocabulary: **implemented + verified**, **implemented, not fully verified**, **partial**, **not implemented**.

| Feature | Status | Evidence / limitation |
| --- | --- | --- |
| Upstream acquisition and lock | implemented + verified | tag/commit, tarball hash, `upstream.lock` |
| OCX identity and native command preservation | implemented + verified | build + contract test + native debug paths |
| `update` collision policy | implemented + verified | contract test; `ocx native update --help` |
| OCX config/storage isolation | implemented + verified | path/config tests; doctor |
| Diagnostics (`doctor`) | implemented + verified | unit test + full CLI run |
| Upstream status/check/changelog | implemented, not fully verified | status + live `ls-remote` check run; changelog path not exercised end to end |
| Voice WAV/convert/model manifest | implemented + verified | unit tests |
| Voice setup download | implemented + verified | real engine + tiny model download, SHA-256, extraction, idempotency |
| Mic capture/transcription | implemented + verified | real microphone captured; EN/FR exact, AR via Piper sample with expected errors |
| Code-aware suggestions | implemented + verified | unit test |
| TUI `/voice` and OCX slash commands | implemented + verified | start/stop recording, microphone and language lists, focused-editor insertion, scrollable model picker, all slash commands smoke-tested |
| Piper TTS | implemented + verified | local Piper Arabic voice produced WAV |
| Project index | implemented + verified | fixture build/query/update tests + CLI |
| Index large-repo performance | implemented, not fully verified | no large benchmark |
| Memory | implemented + verified | CRUD/search/isolation/export/import tests + CLI |
| Secret scanning/redaction | implemented + verified | unit tests + repo/fixture scans |
| Dependency inventory/OSV | implemented + verified | live OSV scan (2,058 packages, 59 findings, 0 critical); triage and accepted risks recorded |
| Policy profile | implemented + verified | fake-config install/uninstall tests + CLI |
| Audit log | implemented + verified | unit test + CLI |
| Server/sandbox inspection | implemented, not fully verified | static run; no OS isolation backend on this host |
| Security audit/report | implemented + verified | fixture audit/report |
| Verification gate | implemented + verified | fixture dry-run/run/security |
| Auto-fix | implemented, not fully verified | not run against a fixable fixture |
| Model list/recommend | implemented + verified | live list (603 models), metadata-backed recommendation |
| Model benchmark | implemented + verified | free model, 1/1 success, 5757 ms, tokens/cost parsing fixed |
| Evaluation harness | implemented + verified | real `typescript-add` run passed; fake-agent integration test |
| Packaging/SHA/SBOM | implemented + verified | package script output with engine/model components |
| Installer/uninstaller (Windows PowerShell) | implemented + verified | local binary install/uninstall |
| Installer (Unix) | implemented, not fully verified | logic run under Git Bash; not run on native Unix |
| Update staging/activation/rollback | implemented + verified | local HTTPS unsigned manifest, stage, Windows swap, rollback; signed pipeline manifest schema generated |
| CI/release workflows | defined, not run | not executed in this session |
| Cross-platform builds | implemented + verified build/hash | six artifacts built and architecture-verified; only Windows x64 executed |
