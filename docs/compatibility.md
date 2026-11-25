# Compatibility

## Upstream baseline

- OpenCode `v2.4.1`, commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`, MIT.
- Bun `1.4.4` is required for source builds.
- The shipping TypeScript CLI is `packages/cli`. The Rust `packages/cli-rs` implementation is not used and upstream documents that it does not ship at this baseline.

## Native behavior

All upstream commands remain: `upgrade`, `uninstall`, `acp`, `api`, `debug`, `auth`, `login`, `mcp`, `plugin`, `models`, `stats`, `mini`, `run`, `session`, `service`, `reload`, `machine`, `pair`, `serve`.

Intentional command-surface change:

- `ocx update` is owned by OCX (release verification/staging).
- `ocx upgrade` remains the native upgrade command.
- The native `update` alias is available through `ocx native update`, which runs the same binary with OCX commands disabled.

Unknown native flags/commands still go through the upstream parser. OCX does not rewrite them.

## Data compatibility

- OCX uses `ocx/` config/data/state/cache roots and its own SQLite files.
- Existing OpenCode config, credentials, sessions, plugins, MCP settings, permissions and project instructions are left intact.
- The optional security profile edits the global OpenCode config only on explicit command, with a backup and exact-rule removal.
- No OCX command migrates or deletes OpenCode data.

## Platform matrix

| Platform | Build | Tests | Notes |
| --- | --- | --- | --- |
| Windows x64 | built + executed | CLI typecheck, 109 OCX tests, CLI contract tests, real voice/model/update checks, TUI spoken dictation, signed artifacts | Symlink privilege was unavailable; app typecheck passes when the declaration link is materialized, otherwise only app fails. |
| Windows ARM64 | cross-built | not executed | Requires Windows ARM64 runtime verification. |
| macOS ARM64 | cross-built | not executed | Requires macOS runtime verification. |
| macOS x64 | cross-built | not executed | Requires macOS runtime verification. |
| Linux x64 | cross-built | not executed | Requires native Linux runtime verification. |
| Linux ARM64 | cross-built | not executed | Requires native Linux ARM64 runtime verification. |

The upstream CLI test suite on this Windows host has known environment-sensitive failures (askpass/service/PTY timeouts, one path-rendering assertion). They are recorded in `docs/baseline/baseline-tests.md` and are not OCX regressions.

## Known upstream baseline issues on Windows

1. `packages/app/src/custom-elements.d.ts` is a symlink; without `SeCreateSymbolicLinkPrivilege`, Git writes the target path as text and `@opencode/app#typecheck` fails. The CLI and OCX build are unaffected.
2. `bun run lint` originally failed in `script/check-greys.ts` because `Bun.Glob` returns backslashes on Windows while the exception list uses POSIX separators. OCX carries a small documented fix.

## Versioning

- OCX version: `0.1.0`.
- Upstream version: `2.4.1`.
- `ocx --version` prints `0.1.0 (OpenCode 2.4.1)`; `ocx version --json` prints both versions, build and platform. The upstream `opencode` build is unchanged.
- OCX follows semantic versioning for its own surface. Upstream syncs are recorded in `upstream.lock` and `docs/upstream/local-patches.md`.

## Compatibility testing

The contract test `packages/cli/test/ocx-contract.test.ts` asserts every native command remains registered, OCX families are additive, `update` is OCX-owned in OCX mode, and the native escape hatch exists. Release verification must also run the upstream CLI suite on each platform before claiming cross-platform support.
