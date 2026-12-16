# Local patches to upstream

Every change to an upstream file is recorded here with its reason, scope and verification. New OCX files live in `overlay/` and are copied into the pinned checkout; they are not patches.

The patch series is applied by `scripts/apply.ts` in filename order and checked by `scripts/verify-separation.ts`.

## 0001 - Root package scripts and security overrides

- **File:** `package.json`
- **Change:** add `dev:ocx`, `build:ocx`, `package:ocx` and `verify:ocx-release`; add the `fast-uri`, `hono` and `@hono/node-server` overrides.
- **Reason:** OCX build entrypoints and the OSV remediation recorded in `reports/vulnerability-findings.md`.
- **Verification:** `bun run lint`, `bun run typecheck`, OCX tests and the live OSV scan.
- **Owner:** OCX release/build owner
- **Removal condition:** upstream publishes equivalent `dev:ocx`/`build:ocx` scripts and overrides are no longer required
- **Upstream status:** OCX-only; upstream does not need these scripts.

## 0002 - CLI workspace dependencies

- **File:** `packages/cli/package.json`
- **Change:** add `@opencode/core` and `@opencode/ocx` workspace dependencies.
- **Reason:** the OCX command handlers import the local service package and core metadata.
- **Verification:** `bun run --cwd packages/cli typecheck` and the host build.
- **Owner:** OCX CLI owner
- **Removal condition:** OCX handlers no longer import core/ocx workspace packages
- **Upstream status:** OCX-only.

## 0003 - OCX build identity

- **File:** `packages/cli/script/build.ts`
- **Change:** accept `--ocx`, name the executable `ocx`, emit `OCX_VERSION`, `OCX_BUILD_COMMIT`, `OCX_UPSTREAM_VERSION`, `OCX_UPDATE_ENDPOINT` and `OCX_BUILD`, and keep the upstream `opencode` build unchanged.
- **Verification:** host build, `ocx version --json`, and six cross-target builds.
- **Owner:** OCX release owner
- **Removal condition:** upstream build provides OCX identity and defines natively
- **Upstream status:** OCX-only.

## 0004 - CLI command registration

- **File:** `packages/cli/src/commands/commands.ts`
- **Change:** append the OCX command tree only when the binary is `ocx` or `OCX_DEV=1`; make `update` OCX-owned in that mode and restore the native alias for `OCX_NATIVE=1`.
- **Verification:** `packages/cli/test/ocx-contract.test.ts` and `ocx native --help`.
- **Owner:** OCX CLI owner
- **Removal condition:** upstream exposes an extension command tree without OCX-specific registration
- **Upstream status:** OCX-only.

## 0005 - CLI handlers and TUI plugin injection

- **Files:** `packages/cli/src/index.ts`, `packages/cli/src/commands/handlers/default.ts`
- **Change:** register the OCX handler tree; pass the OCX TUI plugin list to the TUI when OCX mode is active; report the OCX version from `ocx --version`.
- **Verification:** CLI typecheck, TUI command test, built-binary PTY smoke test.
- **Owner:** OCX CLI/TUI owner
- **Removal condition:** upstream provides host handler/plugin injection APIs
- **Upstream status:** OCX-only.

## 0006 - TUI host-builtin hook

- **Files:** `packages/tui/src/app.tsx`, `packages/tui/src/plugin/context.tsx`, `packages/tui/test/fixture/app.ts`
- **Change:** allow the host to pass additional built-in plugin definitions into the TUI plugin provider.
- **Reason:** `/complete`, `/voice` and the OCX command families are host-owned plugins without replacing the TUI plugin loader.
- **Verification:** `packages/tui/test/plugin-builtins.test.tsx`, `test/plugin-keymap.test.tsx`, and the prompt-completion TUI tests.
- **Owner:** OCX TUI owner
- **Removal condition:** upstream plugin loader accepts host built-ins generically
- **Upstream status:** candidate for an upstream API if the plugin loader exposes host plugins generically.

## 0007 - Windows lint path normalization

- **File:** `script/check-greys.ts`
- **Change:** normalize scanned paths to POSIX separators before matching exceptions.
- **Reason:** `Bun.Glob.scan()` returns backslashes on Windows; the baseline lint reported 172 false positives.
- **Verification:** `bun run lint` on Windows.
- **Owner:** OCX CI owner
- **Removal condition:** upstream normalizes Windows glob paths
- **Upstream status:** candidate for an upstream bug report.

## 0008 - Bundled models.dev snapshot export

- **File:** `packages/core/src/models-dev.ts`
- **Change:** export the already-imported snapshot text as `bundledSnapshotText`.
- **Reason:** OCX model recommendation needs a local metadata fallback when live plugin data is unavailable.
- **Verification:** `ocx model list --json` and model fallback typecheck.
- **Owner:** OCX model owner
- **Removal condition:** upstream exposes a supported bundled-model snapshot API
- **Upstream status:** candidate for a small additive upstream export.


## 0009 - Remote command registration

- **Files:** `packages/cli/src/index.ts`
- **Change:** register the OCX Remote command family in the CLI handler map.
- **Reason:** is the CLI entrypoint for pairing, policy and supervision.
- **Verification:** `test/remote-auth.test.ts`, `test/remote-contract.test.ts`, and the host build.
- **Upstream status:** OCX-only.
- **Owner:** OCX remote owner
- **Removal condition:** upstream provides an equivalent extension command.

## 0010 - TUI remote pairing command

- **Files:** `packages/tui/src/app.tsx`
- **Change:** rename the upstream `/pair` command to `/native-pair` (alias `/web`) in OCX mode, restoring `/pair` when `OCX_NATIVE=1`.
- **Reason:** slash names are global; OCX pairing must be reachable in the TUI without colliding with the upstream command.
- **Verification:** TUI command registration tests, host build and pairing smoke test.
- **Upstream status:** candidate for a namespaced host-command API.
- **Owner:** OCX remote TUI owner
- **Removal condition:** host commands can be namespaced without patching the TUI.

## 0011 - Core provider egress plugin

- **Files:** `packages/core/src/plugin/internal.ts`
- **Change:** register the OCX egress redaction and trust-boundary plugin in the built-in plugin list.
- **Reason:** provider requests must pass a deterministic last-mile redaction/trust boundary.
- **Verification:** `packages/core/test/ocx-egress.test.ts` and the host build.
- **Upstream status:** candidate for a supported core plugin/middleware API.
- **Owner:** OCX security owner
- **Removal condition:** core exposes a supported provider egress middleware.


## 0012 - Model route handler registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register the `ocx model route` handler.
- **Reason:** expose the capability policy without altering the native model list.
- **Verification:** `bun run --cwd upstream/packages/cli typecheck` and `ocx model route --help`.
- **Upstream status:** OCX-only.
- **Owner:** OCX model owner
- **Removal condition:** host command handlers can be registered without patching the CLI index.

## 0013 - Workflow handler registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register durable workflow CLI handlers.
- **Reason:** expose checkpoints/resume/cancel without a custom command loader.
- **Verification:** CLI typecheck, workflow state tests and `ocx workflow --help`.
- **Upstream status:** OCX-only.
- **Owner:** OCX workflow owner
- **Removal condition:** host handlers can be registered without patching the CLI index.

## 0014 - Memory proposal registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register memory propose/proposals/evaluate/approve/reject handlers.
- **Reason:** expose the validated proposal workflow without a custom loader.
- **Verification:** memory store tests, CLI typecheck and `ocx memory --help`.
- **Upstream status:** OCX-only.
- **Owner:** OCX memory owner
- **Removal condition:** host handlers can be registered without patching the CLI index.

## 0015 - Workflow integrate registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register `ocx workflow integrate`.
- **Reason:** complete a checkpoint with its result artifact and advance to review.
- **Verification:** CLI typecheck and workflow smoke.
- **Upstream status:** OCX-only.
- **Owner:** OCX workflow owner
- **Removal condition:** host handlers can be registered without patching the CLI index.

## 0016 - OCX TUI logo

- **File:** `packages/tui/src/logo.ts`
- **Change:** replace the `OPENCODE` block-art splash wordmark with `OCX` in OCX mode; restore the upstream mark when `OCX_NATIVE=1`; keep the Go upsell mark separate.
- **Reason:** the TUI must identify OCX, not upstream OpenCode, while preserving the existing block renderer contract.
- **Verification:** TUI typecheck; 444 TUI tests; `ocx` host build smoke.
- **Upstream status:** OCX-only branding patch.
- **Owner:** OCX branding owner
- **Removal condition:** the TUI exposes a supported logo/theme extension point.

## 0017 - OCX TUI title and epilogue

- **Files:** `packages/tui/src/app.tsx`, `packages/tui/src/util/presentation.ts`
- **Change:** use `OCX` as the terminal title and `ocx` in the exit/continue hint; restore `OpenCode`/`opencode` under `OCX_NATIVE=1`.
- **Reason:** remove the remaining upstream branding leaks from the primary TUI surface.
- **Verification:** TUI typecheck/tests and host smoke.
- **Upstream status:** OCX-only branding patch.
- **Owner:** OCX branding owner
- **Removal condition:** the TUI exposes configurable product title/epilogue strings.

## 0018 - OCX TUI palette

- **File:** `packages/tui/src/theme/assets/v2/opencode.json`
- **Change:** set the default dark neutral surface/text hues to the OCX palette and reserve lime for primary/interactive focus.
- **Reason:** the OCX TUI must have a distinct visual identity instead of upstream black/blue defaults.
- **Verification:** TUI typecheck/tests and host visual smoke.
- **Upstream status:** OCX-only theme palette.
- **Owner:** OCX branding owner
- **Removal condition:** the TUI exposes a supported branded theme entry point.

## 0019 - OCX command-palette key

- **File:** `packages/tui/src/config/keybind.ts`
- **Change:** bind the command palette to `Ctrl+K` as well as the upstream `Ctrl+P`.
- **Reason:** match the OCX keyboard-first design while preserving the upstream binding.
- **Verification:** TUI keybind/palette tests and host smoke.
- **Upstream status:** OCX-only shortcut alias.
- **Owner:** OCX TUI owner
- **Removal condition:** the TUI exposes a supported command-palette keybinding default.


## 0020 - Workflow run registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register `ocx workflow run` with the workflow handler map.
- **Reason:** expose the bounded, explicitly approved external-agent runner through the existing workflow command family.
- **Verification:** CLI typecheck, `ocx workflow run --help`, refusal-without-`--yes` smoke, and approved-run failure reporting.
- **Upstream status:** OCX-only.
- **Owner:** OCX workflow owner
- **Removal condition:** host handlers can be registered without patching the CLI index.

## 0021 - Memory compare registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register `ocx memory compare`.
- **Reason:** add the explicit Compare step between proposal evaluation and owner approval.
- **Verification:** memory store/CLI typecheck and compare fixtures.
- **Upstream status:** OCX-only.
- **Owner:** OCX memory owner
- **Removal condition:** host handlers can be registered without patching the CLI index.

## 0022 - Low-memory build fallback

- **File:** `packages/cli/script/build.ts`
- **Change:** allow `OCX_BUILD_NO_MINIFY=1` and `OCX_BUILD_NO_BYTECODE=1` to disable those bundler options; defaults remain enabled.
- **Reason:** Bun 1.4.5 segfaulted in the bundler on this 8 GB host with minify + bytecode enabled; the fallback produces a valid, larger artifact.
- **Verification:** host build, six-target package, release identity and `ocx version --json`.
- **Upstream status:** OCX-only build fallback.
- **Owner:** OCX release owner
- **Removal condition:** the pinned Bun build no longer crashes on the standard options.

## 0023 - Workflow task registration

- **File:** `packages/cli/src/index.ts`
- **Change:** register `ocx workflow task` with the workflow handler map.
- **Reason:** expose task graph start/verify/complete/fail/block transitions so attached plans can progress and completion gates are reachable.
- **Verification:** CLI typecheck, task graph unit tests, and `workflow start --plan` / `workflow task` smoke.
- **Upstream status:** OCX-only.
- **Owner:** OCX workflow owner
- **Removal condition:** host handlers can be registered without patching the CLI index.


## 0024 - Build metafile

- **File:** `packages/cli/script/build.ts`
- **Change:** enable Bun build `metafile` and emit `build-metafile.json` beside each artifact.
- **Reason:** provide artifact-specific bundled-input evidence for the dependency graph and SBOM.
- **Verification:** CLI typecheck, six-target build, `bun run package`, supply-chain graph generation.
- **Upstream status:** OCX-only.
- **Owner:** OCX release/supply-chain owner
- **Removal condition:** upstream emits comparable per-artifact metafiles.

## 0025 - OCX engine roots isolation

- **File:** `packages/util/src/global-roots.ts`
- **Change:** when `OCX_ISOLATED=1`, root engine data/config/state/cache/tmp under the `ocx` namespace, honor `OCX_*_DIR`/`OCX_HOME`.
- **Reason:** OCX and OpenCode must not share engine databases, service registrations, locks or ports.
- **Verification:** path unit tests, service namespace test, six-target build, TUI smoke with separate roots.
- **Upstream status:** OCX-only; OpenCode behavior unchanged without the flag.
- **Owner:** OCX runtime owner
- **Removal condition:** upstream supports an explicit application namespace.

## 0026 - OCX service registration isolation

- **File:** `packages/cli/src/services/service-config.ts`
- **Change:** when `OCX_ISOLATED=1`, use the `ocx` service channel/registration and a distinct derived port.
- **Reason:** starting OCX and OpenCode together must not restart or replace each other's background service.
- **Verification:** `ocx-isolation.test.ts`, service config tests, concurrent TUI/service smoke.
- **Upstream status:** OCX-only.
- **Owner:** OCX runtime owner
- **Removal condition:** upstream exposes a configurable service namespace/port.

## 0027 - OCX isolated entrypoint

- **File:** `packages/cli/script/build.ts`
- **Change:** use `src/ocx-entry.ts` for OCX binaries; it sets `OCX_ISOLATED` and `OPENCODE_CLIENT=ocx` before importing the CLI.
- **Reason:** global roots and service selection must be isolated before module evaluation.
- **Verification:** host/version smoke, service namespace test, six-target identity.
- **Upstream status:** OCX-only.
- **Owner:** OCX runtime owner
- **Removal condition:** runtime namespace can be selected without a wrapper entrypoint.

## 0028 - OCX-owned update channel

- **File:** `packages/cli/src/commands/handlers/default.ts`
- **Change:** in OCX mode, do not pass the upstream OpenCode `UpdateSource` to the TUI; `ocx native` keeps upstream behavior.
- **Reason:** OCX releases must not surface or install OpenCode updates, and the TUI must not show an OpenCode `/update` command. OCX has its own signed update manifest and `/update` plugin command.
- **Verification:** TUI typecheck, `/update` command inspection, background update env check.
- **Upstream status:** OCX-only; upstream UI unchanged without OCX mode.
- **Owner:** OCX release/TUI owner
- **Removal condition:** upstream supports disabling its updater through public configuration.


## 0029 - Hide OpenCode maintenance commands in OCX

- **File:** `packages/cli/src/commands/commands.ts`
- **Change:** hide `upgrade` and `uninstall` from OCX help; `ocx native` keeps both visible.
- **Reason:** those commands maintain the embedded OpenCode installation, not OCX. OCX updates use its own release channel and the OCX installer/uninstaller.
- **Verification:** CLI typecheck, `ocx --help`, and entrypoint refusal smoke for `ocx upgrade`/`ocx uninstall`.
- **Upstream status:** OCX-only.
- **Owner:** OCX release/CLI owner
- **Removal condition:** upstream exposes a public way to hide installation-maintenance commands.

## 0030 - Exclude optional proprietary Claude Agent SDK from OCX bundles

- **File:** `packages/cli/script/build.ts`
- **Change:** add `#claude-agent-sdk` and `@anthropic-ai/claude-agent-sdk` to the build `external` list so the optional Anthropic-licensed SDK is not redistributed inside OCX binaries. The provider remains opt-in and reports the upstream "Claude Agent SDK isn't installed" message unless a user separately installs it.
- **Reason:** the SDK package declares `SEE LICENSE IN LICENSE.md` (Anthropic PBC, all rights reserved); OCX binaries must not redistribute it. License classification: `docs/security/license-policy.md`.
- **Verification:** host build `bun run build`, `artifacts&#47;bundled-graph.json` must not list `@anthropic-ai/claude-agent-sdk` as bundled, and `ocx version --json`/smoke pass.
- **Owner:** OCX release/build owner
- **Removal condition:** upstream excludes the optional SDK from default bundles or the project documents a redistribution license.
- **Upstream status:** OCX-only license compliance.


## 0031 - Upgrade vulnerable Vite and cross-spawn dev/runtime dependency pins

- **File:** `package.json`, `packages/app/package.json`, `packages/desktop/package.json`, `packages/stories/package.json`, `packages/data/app/package.json`, `services/site/package.json`, `patches/vite@8.2.6.patch`
- **Change:** raise the workspace `vite` catalog from 7.3.7 to 7.3.8, direct Vite pins from 8.2.4 to 8.2.6 (upstream patch updated to `vite@8.2.6.patch`), and `cross-spawn` from 7.0.6 to 7.1.0. `overlay/bun.lock` resolves Vite 6.4.6/7.3.8/8.2.6 and cross-spawn 7.1.0.
- **Reason:** OSV reports critical advisories GHSA-p4f5-76q4-ffq7 (Vite network-exposed dev server RCE) on 6.4.5/7.3.7/8.2.4 and GHSA-ghv9-86vm-4v8m (cross-spawn Windows batch command injection) on 7.0.6. Patch 0031 closes the CI critical dependency gate with available fixed releases.
- **Verification:** `bun install --frozen-lockfile`, `bun run dev:ocx security deps --online --json` reports 0 critical findings; full CI runs typecheck, tests, smoke/acceptance and Android/security jobs.
- **Owner:** OCX security/build owner
- **Removal condition:** upstream updates its Vite/cross-spawn pins or drops the affected dev/site tooling.
- **Upstream status:** OCX-specific security maintenance while OCX pins engine v2.4.3.
