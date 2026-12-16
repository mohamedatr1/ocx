> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# OCX architecture summary

## Shape

OCX is a fork of OpenCode v2.4.1 with an additive product layer:

- `packages/cli` — upstream CLI/TUI plus OCX command spec nodes and thin handlers.
- `packages/ocx` — OCX domain services, storage, security, index, memory, quality, models, eval, voice, diagnostics and upstream tracking.
- `packages/*` — upstream agent/session/provider/MCP/LSP/plugin/TUI/server code, unchanged except the documented local patches.

## Command flow

1. `packages/cli/src/index.ts` installs the plugin runtime, starts the Effect CLI and provides global services.
2. `commands.ts` defines the native tree and appends OCX nodes when the binary is `ocx` or `OCX_DEV=1`.
3. `runtime.ts` binds lazy handler modules; OCX handlers are thin adapters in `commands/handlers/ocx/*`.
4. OCX services are plain TypeScript modules using Bun built-ins (`bun:sqlite`, `Bun.spawn`, `Bun.file`, `Bun.Glob`, `fetch`).
5. Long-running/native commands (`native`, model list) call the same binary or the same server/client path as upstream.

## Storage

- `<ocx data>/index.db` — projects/files/symbols/imports/refs + FTS5.
- `<ocx data>/memory.db` — projects/memories + FTS5.
- `<ocx data>/log/security.jsonl` — redacted audit events.
- `<ocx data>/models` — verified voice models.
- `<ocx data>/eval/results.json` — evaluation runs.
- `<ocx config>/ocx.jsonc` — configuration.

All databases use WAL, foreign keys, busy timeout, transactional migrations and a pre-migration backup. OpenCode databases/config are never migrated.

## Security boundaries

- No new network listener.
- Local commands do not make implicit network calls.
- Secret scanner redacts values and supports a reviewed `.ocxsecretignore`.
- Policy edits are additive, backed up and reversible; the profile is not a sandbox.
- Paths are resolved/contained; symlinks are skipped in indexing; deletion is root-validated.
- Updates require HTTPS, strict semver, SHA-256 and optional signature.

## Local patches

- Windows path normalization in `script/check-greys.ts`.
- OCX command registration/handler mapping and binary/build parameterization.
- `update` ownership with a native escape hatch.

See `docs/upstream/local-patches.md`.
