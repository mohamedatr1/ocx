# Architecture inventory — OpenCode v2.4.1

Inventory produced by reading the pinned source at commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`. This document describes what exists; OCX does not replace any of it.

## Repository shape

- Bun workspace monorepo. Root `package.json` declares workspaces `packages/*`, `packages/plugins/*`, `services/*`, `packages/data/*`.
- Root `postinstall` runs `packages/core/script/fix-node-pty.ts`; `prepare` runs Husky.
- Root `test` intentionally fails: it prints `do not run tests from root` and exits 1. Tests run from package directories.
- Canonical verification command: `bun run check` (oxlint, ast-grep checks, SDK docs, grey check, then `bun turbo typecheck`).
- `bunfig.toml` pins exact dependency versions and points the root test runner at a guard directory, so a root-level `bun test` cannot silently run the whole monorepo.

## Runtime and package boundaries

The root README documents the intended dependency direction:

- `packages/schema`: shared wire and storage contracts.
- `packages/core`: domain behavior and persistence.
- `packages/protocol`: public API definitions.
- `packages/server`: HTTP server and runtime composition.
- `packages/client`: generated TypeScript clients.
- `packages/cli`: command-line entrypoint and service lifecycle.
- `packages/tui`: terminal interface.
- `packages/app`, `packages/desktop`: web and Electron interfaces (not part of OCX).
- `packages/plugin`: plugin API.

`AGENTS.md` adds the hard rule: runtime dependencies flow Schema → Core/Protocol → Server; client runtime code may depend on Schema and Protocol but never Core or Server; `sdk` composes Client, Core, and Server.

## Packages present at baseline

| Path | Package | Role |
| --- | --- | --- |
| `packages/ai` | `@opencode/ai` | Model/provider integration layer |
| `packages/app` | `@opencode/app` | Shared web interface |
| `packages/cli` | `@opencode/cli` | Shipped TypeScript CLI and TUI entrypoint (`opencode`, `opencode2` bins) |
| `packages/cli-rs` | `@opencode/cli-rs` | Experimental Rust native CLI; its README states the binary `opencode-native` "does not ship yet" |
| `packages/client` | `@opencode/client` | Generated TypeScript clients |
| `packages/codemode` | `@opencode/codemode` | Confined code execution over schema-described tools |
| `packages/core` | `@opencode/core` | Domain behavior, database, sessions, tools, permissions, LSP, VCS, MCP |
| `packages/data/*` | `@opencode/data-*` | Telemetry/data services |
| `packages/desktop` | `@opencode/desktop` | Electron desktop app (out of scope) |
| `packages/gui-plugins` | `@opencode/gui-plugins` | Web/desktop GUI plugin host |
| `packages/http-recorder` | `@opencode/http-recorder` | HTTP/WebSocket record-replay cassettes |
| `packages/httpapi-codegen` | `@opencode/httpapi-codegen` | HTTP API generation |
| `packages/latex`, `packages/merman`, `packages/patchmark` | renderers/parsers | Feature-specific libraries |
| `packages/nav-menus` | `@opencode/nav-menus` | UI navigation metadata |
| `packages/plugin`, `packages/plugin-browser`, `packages/plugins/*` | plugin host and bundled plugins | Extension points |
| `packages/process-daemon/npm` | `@opencode/pty` | PTY service |
| `packages/protocol` | `@opencode/protocol` | Public HTTP API schemas |
| `packages/schema` | `@opencode/schema` | Shared schemas and config contracts |
| `packages/script` | `@opencode/script` | Build/release scripting helpers |
| `packages/sdk` | `@opencode/sdk` | Client composition |
| `packages/server` | `@opencode/server` | HTTP server |
| `packages/session-ui`, `packages/stories`, `packages/theme`, `packages/ui` | UI packages | Not part of OCX |
| `packages/simulation` | `@opencode/simulation` | Simulation harness |
| `packages/tui` | `@opencode/tui` | Terminal UI |
| `packages/util` | `@opencode/util` | Shared utilities, global paths, process, flock, observability |

`services/*` contains `data`, `files`, `legacy`, `site`, `update`. `specs/v2` holds protocol specifications.

## CLI entrypoint and command registration

- Entry: `packages/cli/src/index.ts`. It installs proxy-bypass environment defaults, bootstraps the plugin runtime, sets up signal handling, and runs the Effect CLI.
- Command tree: `packages/cli/src/commands/commands.ts`. A single `Root` `Spec` declares every native command and its arguments/flags (`run`, `serve`, `auth`, `models`, `session`, `service`, `plugin`, `mcp`, `debug`, `upgrade`, `uninstall`, `api`, `acp`, `machine`, `pair`, `reload`, `mini`, `stats`).
- Handler binding: `packages/cli/src/index.ts` maps each command node to a lazily imported handler module under `packages/cli/src/commands/handlers/`.
- The root command name is a build-time define: `declare const OPENCODE_CLI_NAME: string | undefined` in `commands.ts`, defaulting to `"opencode"`. The build sets it to `'opencode'`.
- `packages/cli/src/framework/spec.ts` builds command nodes; `framework/runtime.ts` wires lazy handlers and `--print-logs`.
- Native command aliases exist. In particular `upgrade` has the alias `update`. OCX therefore has to resolve a name collision for its own `ocx update` command (see the feature matrix).

## Build and distribution

- `packages/cli/script/build.ts` compiles standalone binaries with `Bun.build({ compile: ... })` for a matrix of platforms/architectures, including baseline (non-AVX2) and musl variants.
- Build-time defines include `OPENCODE_VERSION`, `OPENCODE_CLI_NAME`, `OPENCODE_CHANNEL`, `OPENCODE_ARTIFACT`, `OPENCODE_RELEASE_HIGHLIGHTS`, `OPENCODE_LIBC`, and `FFF_LIBC`.
- `--single` builds only the current platform/arch; `OPENCODE_TARGET=<target>` selects one matrix entry.
- Output layout: `dist/cli-<platform>-<arch>/bin/opencode` (each target directory also receives a generated `package.json`).
- `packages/cli/script/build-node.ts` is a separate Node SEA pipeline and is not the default distribution path.
- Root `pack` script delegates to `script/pack.ts`; `packages/cli/script/pack.ts` repackages an existing `dist/`.

## Configuration and data (summary; exact paths in `docs/feature-matrix.md`)

- Global paths are defined in `packages/util/src/global.ts` using the platform root resolver in `packages/util/src/global-roots.ts`; app namespace is `opencode`.
- `OPENCODE_CONFIG_DIR` overrides the config directory at CLI startup; `OPENCODE_TEST_HOME` overrides the home used for tests.
- `OPENCODE_DB` can select a database path; `packages/cli/src/database-path.ts` resolves the default.
- The CLI has a background service model (`opencode service ...`) and a `serve` HTTP API. Server mode is opt-in and unauthenticated unless `OPENCODE_SERVER_PASSWORD` is set; the upstream `SECURITY.md` explicitly says the permission system is not an OS sandbox.

## Testing conventions

- Package-local `bun test`. Typical script: `bun test --timeout 30000 --only-failures`.
- Test files live in `src/**/*.test.ts` or package-local `test/**/*.test.ts`.
- `packages/core` has a package `bunfig.toml` preload that sets an in-memory database and a test temp-dir helper.
- CI runs `bun turbo test --affected --concurrency=3` and `bun turbo typecheck --concurrency=3`.
- Typecheck uses Bun's `bun check` locally and `tsc -b` / `tsc --noEmit` in CI.
- TUI renderer tests use OpenTUI test helpers and are documented in the `tui-tests` project skill; subprocess/unit tests use the `unit-tests` skill.

## Baseline risks identified before modification

1. The Windows checkout lacks real symlinks, which can disturb checks that import linked declaration files or web assets.
2. The upstream root test script fails by design; a naive "run all tests from root" is not a valid baseline.
3. The build matrix is large. A local baseline must use `--single` and must state that it does not constitute cross-platform verification.
4. The Native Rust CLI is not a shipping product at this baseline; OCX must build on `packages/cli`.
5. `update` is already a native alias. OCX owns `ocx update`, so collision handling is required and must be documented and tested.
