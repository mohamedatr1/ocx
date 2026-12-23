# Compatibility

## Upstream baseline

- engine `v2.6.7`, commit `e78283a2217c8c7501c5b45a4687ab1781f8e8c2`, MIT (current `main` pin; the published 1.0.0 release remains engine `v2.4.3`).
- Bun `1.4.4` is required for source builds.
- The shipping TypeScript CLI is `packages/cli`. The Rust `packages/cli-rs` implementation is not used and upstream documents that it does not ship at this baseline.

## Native behavior

All upstream commands remain: `upgrade`, `uninstall`, `acp`, `api`, `debug`, `auth`, `login`, `mcp`, `plugin`, `models`, `stats`, `mini`, `run`, `session`, `service`, `reload`, `machine`, `pair`, `serve`.

Intentional command-surface change:

- `ocx update` is owned by OCX (release verification/staging).
- `ocx upgrade` remains the native upgrade command.
- The native `update` alias is available through `ocx native update`, which runs the same binary with OCX commands disabled and the core OCX plugin skipped.
- `ocx native` restores upstream `/pair`, the upstream logo and no OCX TUI plugins through `OCX_NATIVE=1`. It is still not a separately compiled native build: a plain build from the patched source carries OCX branding unless launched with `OCX_NATIVE=1`. This remains a Phase 1 limitation.

Unknown native flags/commands still go through the upstream parser. OCX does not rewrite them.

## Data compatibility

- OCX uses `ocx/` config/data/state/cache roots and its own SQLite files.
- Existing engine config, credentials, sessions, plugins, MCP settings, permissions and project instructions are left intact.
- The optional security profile edits the global engine config only on explicit command, with a backup and exact-rule removal.
- OCX does not generally migrate or delete upstream data. Completion learning-store migration reads/removes its legacy completion state; that exception is documented in the evolution audit.

## Platform matrix

| Platform | Build | Tests | Notes |
| --- | --- | --- | --- |
| Windows x64 | built + executed | locally and in CI: 270 OCX tests, CLI contract tests, full typecheck, lint, voice/model/update checks, TUI spoken dictation, project-key-signed artifacts; 200 CLI completion/command tests and 3 prompt-completion TUI tests pass on the host build | Symlink privilege was unavailable locally; app typecheck passes when the declaration link is materialized. Hosted CI passes. |
| Linux x64 | built + executed in CI | 270 OCX tests, CLI contract tests, full typecheck, lint, host build and smoke test | Not executed on the local Windows host. |
| macOS Intel | built + executed in CI | 270 OCX tests, CLI contract tests, full typecheck, lint, host build and smoke test | Native Intel runner. |
| Windows ARM64 | built + executed in CI | full host test/build/smoke | Native `windows-11-arm` runner. |
| macOS ARM64 | built + executed in CI | full host test/build/smoke | Native `macos-15` Apple Silicon runner. |
| Linux ARM64 | built + executed in CI | full host test/build/smoke | Native `ubuntu-24.04-arm` runner. |

Current local build `251b3d9a40` passes `bun run check`, release identity verification and acceptance; exact acceptance HEAD `251b3d9a40`. Hosted CI run `46527195985` passed 9/9 jobs at `4b9aaacf19`, and hosted release run `46520462724` built all six native targets and passed verify. Local release artifacts are signed with the project-local key; they are not published as an independent trust channel.

The upstream CLI test suite on the Windows build host has known environment-sensitive failures (askpass/service/PTY timeouts, one path-rendering assertion). They are recorded in `docs/baseline/baseline-tests.md` and are not OCX regressions. CI runs the full OCX suite, the CLI/TUI contract tests, the full monorepo typecheck and lint; the complete upstream CLI/TUI suites remain environment-sensitive.

## Known upstream baseline issues on Windows

1. `packages/app/src/custom-elements.d.ts` is a symlink; without `SeCreateSymbolicLinkPrivilege`, Git writes the target path as text and `@opencode/app#typecheck` fails. The CLI and OCX build are unaffected.
2. `bun run lint` originally failed in `script/check-greys.ts` because `Bun.Glob` returns backslashes on Windows while the exception list uses POSIX separators. OCX carries a small documented fix.

## Versioning

- OCX version: `1.0.0` (maintenance sync).
- Upstream version: `2.6.7`.
- `ocx --version` prints `ocx v1.0.0 (OpenCode 2.6.7)`; `ocx version --json` prints both versions, build and platform. The upstream `opencode` build is unchanged.
- OCX follows semantic versioning for its own surface. Upstream syncs are recorded in `upstream.lock` and `docs/upstream/local-patches.md`.

## Compatibility testing

The contract test `packages/cli/test/ocx-contract.test.ts` asserts every native command remains registered, OCX families are additive, `update` is OCX-owned in OCX mode, and the native escape hatch exists. CI runs this test and the TUI command test on Linux x64/ARM64, Windows x64/ARM64 and macOS Intel/ARM64. Full upstream CLI/TUI suites still need clean-runner closure before claiming broad cross-platform support.
