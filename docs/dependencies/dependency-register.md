# Dependency register

OCX adds a deliberately small dependency surface on top of the pinned OpenCode workspace.

| Dependency | Scope | Reason | License | Platform | Notes |
| --- | --- | --- | --- | --- | --- |
| `jsonc-parser` (3.3.1) | OCX config edits | preserve comments when editing JSONC; already in the CLI | MIT | all | no native code |
| `minimatch` (10.2.5) | ignore matching | gitignore-style patterns; upgrade to 11 breaks nested glob 9 consumers (documented medium advisory) | ISC | all | pure JS |
| Bun built-ins | runtime | `bun:sqlite`, `Bun.spawn`, `Bun.file`, `Bun.Glob`, `Bun.CryptoHasher` | MIT | all Bun targets | no extra package |
| `web-tree-sitter` | upstream CLI | existing upstream dependency; not added by OCX | MIT | all | OCX 0.1 uses a structure-aware extractor; no new parser dependency |
| whisper.cpp CLI | optional external binary | local speech recognition | MIT | Windows/Linux pinned assets; macOS user-provided | verified SHA-256 archive download |
| whisper models | optional download | local recognition data | MIT (OpenAI Whisper weights) | data | SHA-256 pinned |
| Piper | optional external binary | local speech synthesis | MIT | Windows/macOS/Linux | not bundled; tested with a local voice |
| Piper voices | optional download | local speech synthesis data | per voice | data | not bundled by OCX |
| OSV API | optional network service | vulnerability data | service terms | HTTP | package names/versions only |

## Transitive and upstream dependencies

The full upstream dependency graph is retained in `bun.lock`. It is not re-listed here; the release process generates a CycloneDX SBOM from the lockfile.

## Rules

- Exact versions only.
- No new native dependency without per-platform testing.
- No telemetry SDK.
- No HTTP client library (fetch is built in).
- No speech-recognition npm package (external local engine, argv execution).
- Any new dependency requires a row here, a license check and a reason in the PR.
