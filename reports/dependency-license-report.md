> **Current license evidence (updated 2026-12-16, OCX 1.0.0).** The 1.0.0 license classification below supersedes earlier dependency-override notes retained as historical context. This is an engineering classification, not a legal opinion.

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

## Release 1.0.0 license classification (2026-12-16)

Reviewed and classified in `docs/security/license-policy.md` with notices in
`THIRD_PARTY_NOTICES.md` (engineering classification, not a legal opinion):

- `@anthropic-ai/claude-agent-sdk` (`SEE LICENSE IN LICENSE.md`, Anthropic PBC
  all rights reserved) — **excluded from OCX compiled bundles** by patch
  `0030-exclude-proprietary-claude-sdk.patch`; optional provider is not
  redistributed and requires separate user installation.
- `@opentui/core-*` (`MIT AND LGPL-2.1-or-later`, with component notices in the
  package) — allowed with notices/source attribution.
- `caniuse-lite` (`CC-BY-4.0`) and `spdx-exceptions` (`CC-BY-3.0`) — allowed
  with attribution notices.
- `bun run license:audit` classifies these accordingly; the SBOM is published
  with checksums. No independent legal review is claimed.

## Artifact bundled graph (Phase 10)

Per-artifact `build-metafile.json` evidence and `artifacts/bundled-graph.json`
list bundled packages. The initial 316–317-package graph flagged the four
expressions above; the 1.0.0 host build externalizes the proprietary Claude
Agent SDK. See `docs/engineering/OCX_SUPPLY_CHAIN.md`.
