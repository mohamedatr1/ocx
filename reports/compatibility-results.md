> Development-fork evidence. For the current standalone overlay build, see `reports/session-final-report.md` and `reports/standalone-validation.md`.

# Compatibility results

## Current standalone addendum

- Windows x64 build `17aef38`: contract tests, 104 OCX tests, 6 CLI/TUI tests and 5 targeted TUI plugin/keymap tests pass.
- Real TUI spoken dictation and composer insertion verified; `/model` and all 11 OCX slash commands exercised.
- Upstream CLI suite on this host remains 416 pass, 20 skip, 5 fail, 1 error; the full TUI suite has 8 environment-sensitive failures.
- Cross-platform binaries were built but not executed; native compatibility is not claimed.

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
- Root typecheck: 37/37 tasks pass when the `packages/app` declaration symlink is materialized (environment workaround); without symlink privilege only that app file fails.
- CLI tests: 416 pass, 20 skip, 5 fail, 1 error; failures are environment-sensitive (askpass/service/PTY/path).
- Web app typecheck: passes with the symlink materialized; blocked without it.

## Data compatibility

- OCX paths are separate; no OpenCode data migration was performed.
- A fake OpenCode config was used for profile install/uninstall; the real user config was not modified in testing.
- No existing OpenCode session/credential/plugin/MCP data was read destructively.

## Conclusion

Native command compatibility is covered by source-level contract tests and a built-binary smoke test. Cross-platform compatibility and the full upstream suite on clean runners remain release-gate items.
