> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Dependency and license report

## OCX-added dependencies

Two direct dependencies, both already used by the upstream workspace:

| Package | Version (override) | License | Reason | Verified |
| --- | --- | --- | --- | --- |
| `jsonc-parser` | 3.3.1 | MIT | comment-preserving JSONC config edits | repository/lockfile |
| `minimatch` | 10.2.5 | ISC | gitignore-style matching; 11.0.1 override rejected because it breaks nested glob 9 consumers | tests/typecheck |

## Security overrides

The root `overrides` block pins security fixes for transitive packages: `fast-uri` 3.1.9, `hono` 4.13.16, `@hono/node-server` 2.1.6. Re-run the OSV scan and typecheck/tests after changing them.

No new native dependency, HTTP client, telemetry SDK or speech-recognition npm package was added.

## Upstream dependency graph

- `bun.lock` contains the full graph (1,600+ packages).
- The release package script generates a CycloneDX 1.5 SBOM from `bun.lock` plus pinned voice-model entries.
- A full automated license audit of every transitive upstream package was **not** run in this session. License inventory notes the dominant permissive licenses but does not claim a complete legal review.
- Upstream MIT notices are retained in `LICENSE`/`NOTICE`.

## Voice artifacts

- whisper.cpp engine: MIT, external optional binary, not redistributed.
- whisper models (tiny/base/small): MIT (OpenAI Whisper weights via whisper.cpp), optional downloads, SHA-256 pinned.
- Arabic dialectal fine-tune (`arabic-dialectal`): Apache-2.0 (oddadmix source model, GGML conversion by JoaoZaokk), optional download, SHA-256 pinned.
- Piper: MIT, optional external binary.
- Piper voices: per-voice licenses; not bundled or downloaded by OCX.

## Blockers

- Any upstream dependency with an undeclared or incompatible license must be resolved before release.
- The SBOM must be published with checksums and reviewed by the release owner.

## Artifact bundled graph (Phase 10)

The current six-target build has per-artifact `build-metafile.json` evidence and
`artifacts/bundled-graph.json` with 316–317 bundled packages per artifact (64
with source-import evidence). Four bundled packages have unknown/missing license
expressions: `@anthropic-ai/claude-agent-sdk` (`SEE LICENSE`),
`@opentui/core-*` binaries (`MIT AND LGPL-2.1-or-later`), `caniuse-lite`
(`CC-BY-4.0`) and `spdx-exceptions` (`CC-BY-3.0`). These are explicit review
items, not approvals. See `docs/engineering/OCX_SUPPLY_CHAIN.md`.
