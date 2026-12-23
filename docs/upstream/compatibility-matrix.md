# Upstream compatibility matrix

| Upstream area | Baseline version | OCX integration | Local patch | Compatibility test |
| --- | --- | --- | --- | --- |
| CLI command tree | v2.6.7 | OCX commands appended; native commands preserved | yes | `packages/cli/test/ocx-contract.test.ts` |
| CLI name | `OPENCODE_CLI_NAME` | build define `ocx` | build parameterization | built binary smoke test |
| `upgrade`/`update` | `upgrade` alias `update` | `update` owned by OCX; native alias via `ocx native` | yes | contract test + manual native run |
| Session engine | core | unchanged | no | upstream suite |
| Provider/model catalog | core/server | read via existing server/client | no | upstream suite + `ocx model list` smoke |
| Permissions | schema/core | optional profile uses existing arrays | no (config edit only) | profile tests |
| Policies | schema/core | optional profile uses existing arrays | no | profile tests |
| MCP/plugins/skills | core/plugin | not managed by OCX; reported only | no | upstream suite |
| LSP | core | unchanged | no | upstream suite |
| TUI | tui | host-builtin plugin hook; `/complete`, `/voice` and `/ocx` commands; focused-editor insertion; ghost-text completion via renderer post-process | yes | `plugin-builtins.test.tsx`, `plugin-keymap.test.tsx`, prompt-completion TUI tests, PTY smoke |
| Server | server | OCX adds no listener for ordinary commands; optional `ocx remote` starts an explicitly requested signed listener | no | upstream suite + `ocx security server` |
| Global paths | util | OCX uses its own namespace | no | path tests |
| Database | core/cli | separate OCX databases | no | migration/integrity tests |
| Build | cli/script | second binary name + defines | yes | build + package smoke |
| Lint check | script/check-greys.ts | Windows path fix | yes | `bun run lint` |
| Rust CLI | packages/cli-rs | not used | no | n/a (does not ship upstream) |

## Affected-version discipline

A security advisory’s affected range is recorded exactly. OCX does not label the pinned v2.6.7 release vulnerable merely because an older version was affected. Each advisory is evaluated against the pinned code and the OCX integration path.
