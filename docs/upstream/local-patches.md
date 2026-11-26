# Local patches to upstream

Every change to an upstream file is recorded here with its reason, scope and verification. New OCX files live in `overlay/` and are copied into the pinned checkout; they are not patches.

The patch series is applied by `scripts/apply.ts` in filename order and checked by `scripts/verify-separation.ts`.

## 0001 - Root package scripts and security overrides

- **File:** `package.json`
- **Change:** add `dev:ocx`, `build:ocx`, `package:ocx` and `verify:ocx-release`; add the `fast-uri`, `hono` and `@hono/node-server` overrides.
- **Reason:** OCX build entrypoints and the OSV remediation recorded in `reports/vulnerability-findings.md`.
- **Verification:** `bun run lint`, `bun run typecheck`, OCX tests and the live OSV scan.
- **Upstream status:** OCX-only; upstream does not need these scripts.

## 0002 - CLI workspace dependencies

- **File:** `packages/cli/package.json`
- **Change:** add `@opencode/core` and `@opencode/ocx` workspace dependencies.
- **Reason:** the OCX command handlers import the local service package and core metadata.
- **Verification:** `bun run --cwd packages/cli typecheck` and the host build.
- **Upstream status:** OCX-only.

## 0003 - OCX build identity

- **File:** `packages/cli/script/build.ts`
- **Change:** accept `--ocx`, name the executable `ocx`, emit `OCX_VERSION`, `OCX_BUILD_COMMIT`, `OCX_UPSTREAM_VERSION`, `OCX_UPDATE_ENDPOINT` and `OCX_BUILD`, and keep the upstream `opencode` build unchanged.
- **Verification:** host build, `ocx version --json`, and six cross-target builds.
- **Upstream status:** OCX-only.

## 0004 - CLI command registration

- **File:** `packages/cli/src/commands/commands.ts`
- **Change:** append the OCX command tree only when the binary is `ocx` or `OCX_DEV=1`; make `update` OCX-owned in that mode and restore the native alias for `OCX_NATIVE=1`.
- **Verification:** `packages/cli/test/ocx-contract.test.ts` and `ocx native --help`.
- **Upstream status:** OCX-only.

## 0005 - CLI handlers and TUI plugin injection

- **Files:** `packages/cli/src/index.ts`, `packages/cli/src/commands/handlers/default.ts`
- **Change:** register the OCX handler tree; pass the OCX TUI plugin list to the TUI when OCX mode is active; report the OCX version from `ocx --version`.
- **Verification:** CLI typecheck, TUI command test, built-binary PTY smoke test.
- **Upstream status:** OCX-only.

## 0006 - TUI host-builtin hook

- **Files:** `packages/tui/src/app.tsx`, `packages/tui/src/plugin/context.tsx`, `packages/tui/test/fixture/app.ts`
- **Change:** allow the host to pass additional built-in plugin definitions into the TUI plugin provider.
- **Reason:** `/complete`, `/voice` and the OCX command families are host-owned plugins without replacing the TUI plugin loader.
- **Verification:** `packages/tui/test/plugin-builtins.test.tsx`, `test/plugin-keymap.test.tsx`, and the prompt-completion TUI tests.
- **Upstream status:** candidate for an upstream API if the plugin loader exposes host plugins generically.

## 0007 - Windows lint path normalization

- **File:** `script/check-greys.ts`
- **Change:** normalize scanned paths to POSIX separators before matching exceptions.
- **Reason:** `Bun.Glob.scan()` returns backslashes on Windows; the baseline lint reported 172 false positives.
- **Verification:** `bun run lint` on Windows.
- **Upstream status:** candidate for an upstream bug report.

## 0008 - Bundled models.dev snapshot export

- **File:** `packages/core/src/models-dev.ts`
- **Change:** export the already-imported snapshot text as `bundledSnapshotText`.
- **Reason:** OCX model recommendation needs a local metadata fallback when live plugin data is unavailable.
- **Verification:** `ocx model list --json` and model fallback typecheck.
- **Upstream status:** candidate for a small additive upstream export.
