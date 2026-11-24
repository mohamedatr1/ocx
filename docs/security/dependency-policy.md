# Dependency policy

## Rules

1. Every new runtime dependency needs a documented reason in `docs/dependencies/dependency-register.md`: capability, alternative considered, license, maintenance signal, platform support, and risk.
2. Prefer existing workspace dependencies over adding new ones.
3. Prefer permissive licenses (MIT, ISC, BSD, Apache-2.0). Copyleft or source-available licenses require explicit review and a note in `license-inventory.md`.
4. Exact versions only. The repository's `bunfig.toml` and lockfile are authoritative.
5. No dependency may execute arbitrary install scripts without review. Bun's trusted-dependency list must be explicit.
6. A dependency with no release in 24 months, no maintainer response, or a history of unresolved critical advisories requires justification.
7. Model weights and voice packs are dependencies for licensing purposes. Their licenses are audited separately; open weights do not imply an unrestricted license.
8. Do not bundle large model weights in the main executable. Downloads are optional, versioned, hashed and licensed.
9. Native modules must be exercised on every supported platform or documented as unavailable.
10. Lockfile changes are reviewed like code. CI installs with `--frozen-lockfile`.

## Verification before adding a dependency

- Official repository and publisher identity.
- License text and transitive license obligations.
- Maintenance activity and release cadence.
- Known vulnerabilities and advisory history.
- Platform matrix and build requirements.
- Runtime cost and binary size impact.
- Whether the functionality already exists in the workspace.

## Current OCX dependency posture

OCX intentionally keeps its own dependency surface small:

- Bun built-ins (`bun:sqlite`, `Bun.spawn`, `Bun.file`, `Bun.Glob`) for storage, execution and filesystem work.
- `jsonc-parser` for comment-preserving config edits (already used by the CLI).
- `minimatch` for ignore-pattern evaluation (already used by `@opencode/util`).
- No HTTP client library; `fetch` is built in.
- No speech-recognition npm dependency; the local engine is an external `whisper.cpp` binary invoked with argv arrays and verified model files.
- No telemetry SDK.

## SBOM

Release builds generate an SBOM in CycloneDX JSON. The SBOM covers runtime JavaScript dependencies, bundled native artifacts, and separately downloaded model/voice artifacts (with hashes and licenses). It is published with release artifacts and checksummed.
