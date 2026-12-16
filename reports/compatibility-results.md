> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> Current standalone evidence is in `reports/FINAL_REPORT.md` and `reports/standalone-validation.md`. This file retains the upstream command-surface details.

# Compatibility results

## Current standalone addendum

- Windows x64 build `52855ba`: contract tests, 121 OCX tests, 6 CLI/TUI tests and 5 targeted TUI plugin/keymap tests pass.
- CI passes on Linux x64, Windows x64 and macOS Intel; lint, full typecheck, separation and security inventory pass.
- Real TUI spoken dictation and composer insertion verified; `/model` and all 11 OCX slash commands exercised.
- Upstream CLI suite on this host remains 416 pass, 20 skip, 5 fail, 1 error; the full TUI suite has 8 environment-sensitive failures.
- Windows ARM64, macOS ARM64 and Linux ARM64 binaries were cross-built but not executed; native ARM compatibility is not claimed.

## Upstream command surface

| Check | Result |
| --- | --- |
| All native command names present in source | pass (contract test) |
| OCX families additive | pass |
| `update` owned by OCX in OCX mode | pass |
| Native `update` alias reachable via `ocx native` | pass (`ocx native update --help`) |
| Native `debug paths home` through escape hatch | pass |
| Built `opencode` (non-OCX) build keeps its alias/command tree | by construction (`ocxEnabled=false` when `OPENCODE_CLI_NAME=opencode`); not rebuilt after the final change |

## Upstream checks on this host

- Lint: pass after a documented Windows path normalization fix.
- CLI typecheck: pass.
- Root typecheck: 37/37 tasks pass in the current tree and in CI.
- CLI tests: 416 pass, 20 skip, 5 fail, 1 error; failures are environment-sensitive (askpass/service/PTY/path).
- Web app typecheck: passes with the symlink materialized; blocked without it.

## Data compatibility

- OCX paths are separate; no OpenCode data migration was performed.
- A fake OpenCode config was used for profile install/uninstall; the real user config was not modified in testing.
- No existing OpenCode session/credential/plugin/MCP data was read destructively.

## Conclusion

Native command compatibility is covered by source-level contract tests, a built-binary smoke test and CI on Linux x64, Windows x64 and macOS Intel. Native ARM execution and the full upstream CLI/TUI suites on clean runners remain release-gate items.
