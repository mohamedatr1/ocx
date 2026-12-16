# Baseline test and check results

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Environment at acquisition:

| Item | Value |
| --- | --- |
| Host | Windows (win32 x64) |
| Bun used | 1.4.4 (official release, checksum-verified) |
| Node | v24.14.1 (not used for the baseline) |
| Checkout | pinned upstream commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`, tag `v2.4.1` |
| Symlinks | Not materialized (Windows account lacks symlink privilege) |

All commands were run with the checksum-verified Bun 1.4.4 binary, from the repository root unless noted.

## Install

```sh
bun install --frozen-lockfile
```

Result: success. 1,386 packages installed on the first pass (before the `services/*` and `sdks/*` directories finished materializing), then 199 additional workspace links on the second pass. The lockfile was not modified.

Notable warnings (upstream, not OCX):

- `patches/@standard-community%2Fstandard-openapi@0.2.9.patch no longer applies` and three similar patch warnings.
- Platform-specific native packages were skipped as expected on Windows x64.
- `Blocked 3 postinstalls` after the second install; these are not needed for the CLI baseline. (Investigate before release if the package is used.)

## Lint

```sh
bun run lint
```

**First baseline result: FAILED (exit 1).** The failure is an upstream Windows path-separator bug in `script/check-greys.ts`:

- `Bun.Glob` returns paths with backslashes on Windows (`services\site\src\app.css`).
- The stylesheet exception list in `check-greys.ts` matches POSIX separators (`/component\/video-editor\//`, `/style\/token\/color\.css$/`).
- As a result, files that are explicitly exempted were reported as violations: 172 "greys off the shared scale", including `services/site/src/component/video-editor/editor.css` and `services/site/src/style/token/color.css` — both on the exception list.

This is not caused by OCX code and not caused by a source modification. It is recorded as an upstream baseline failure on Windows.

**Local patch applied for baseline verification:** normalize glob results to forward slashes before matching:

```diff
-).flat()
+).flat().map((file) => file.replaceAll("\\", "/"))
```

After the patch, `bun run lint` exits **0** with Bun 1.4.4. The remaining output is warnings (oxlint anti-slop warnings, one ast-grep `unused-suppression` help message) and the SDK documentation check reports `0 problem(s)`.

## Typecheck

```sh
bun run typecheck
```

**Result without symlink materialization: FAILED (exit 1) — environment limitation.** 29 of 34 tasks passed; only `@opencode/app#typecheck` failed because `packages/app/src/custom-elements.d.ts` was a link-target text file.

**Result with the declaration file materialized for verification:** `37 successful, 37 total` (exit 0), including app, CLI, ocx, server, SDK, TUI, desktop and simulation. The committed tree retains the upstream symlink mode; release CI must use a checkout with real symlinks.

The Windows account lacks `SeCreateSymbolicLinkPrivilege`, so this is a host limitation, not an OCX code failure.

## Package tests

```sh
cd packages/cli
bun run test
bun run typecheck
```

`bun run typecheck` from `packages/cli`: **PASS** — `No type errors in 2,110 files across 2 projects [42.43s]`.

`bun run test` from `packages/cli`: **FAILED — 416 passed, 20 skipped, 5 failed, 1 error** (441 tests / 62 files, 612.84s). The failing tests are environment-sensitive and time out on this Windows host:

| Test | Observed |
| --- | --- |
| `the executable askpass branch returns only the response, without CLI output` | timed out after 30,002ms |
| `debug paths command > prints resolved global paths without starting a server` | assertion mismatch; Windows path rendering / server startup |
| `mini handler passes resolved CLI keybindings to the runtime` | `ShellError: Failed with exit code 1` |
| `deleting a failed service registration stops its owner` | timed out waiting for service registration (20,614ms) |
| `upgrade command > is registered in root help and documents its options` | timed out after 30,000ms |
| one additional error | reported by the runner; see the full log excerpt in `reports/` when produced |

These are recorded as **upstream baseline failures on this host**, not as OCX regressions. They are concentrated in subprocess/service/PTY tests, which is consistent with the environment (Windows, no symlink privilege, background service already running from a different OpenCode version). The 416 passing tests are the meaningful baseline for the CLI package.

## Build

```sh
bun run --cwd packages/cli build --single --skip-web-ui --skip-install
```

Result: **PASS** (exit 0) after two environment adjustments:

1. The first attempt ran the build's all-platform native dependency install and failed with repeated `ENOSPC` while extracting packages into Bun's cache. The C: drive has under 1 GB free; F: has 66 GB. This is an environment limitation, not a source error. The build was retried with `--skip-install` so it used the already-installed host dependencies.
2. `--single` builds only the Windows x64 target and `--skip-web-ui` skips the web asset archive. The OCX CLI does not ship the web UI.

Artifact verified:

```text
packages/cli/dist/cli-windows-x64/bin/opencode.exe (251,317,248 bytes)
--version -> opencode v0.0.0-main-202611241626
--help    -> native command tree renders, exit 0
```

The version string is not `2.4.1` because the upstream build takes `OPENCODE_VERSION`/`OPENCODE_CHANNEL` from the release environment; a local build falls back to a branch-based `0.0.0-main-<timestamp>` version. This is upstream build behavior, not a source error. OCX release builds must set the upstream version and channel explicitly (and add the OCX version separately).

This is a host-only baseline. It does not verify macOS, Linux, ARM64, musl, installers, or the web UI.

## Root test guard

The root `bun run test` script intentionally exits 1 (`echo 'do not run tests from root' && exit 1`), and `bunfig.toml` points Bun's root test discovery at a guard directory. This was verified by reading the configuration; the root test script was not treated as a test suite.

## Interpretation

- Any failure recorded above must be classified as **upstream baseline**, **environment limitation**, or **OCX regression** in later reports.
- A Windows symlink limitation is an environment constraint. It can affect web/UI checks; it does not affect the CLI runtime used by OCX.
- The baseline is not "all green" merely because the product compiles. The exact commands and statuses above are the evidence.
