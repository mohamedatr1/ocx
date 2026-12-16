> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Upstream diff review

This review covers the differences between the pinned upstream v2.4.1 checkout and the OCX working tree at the 0.1.0 engineering release.

## Tracked upstream files modified

| File | Lines | Reason | Risk |
| --- | --- | --- | --- |
| `packages/cli/src/commands/commands.ts` | +13/-1 | append OCX command nodes; conditional `update` collision policy; OCX root description | low; native spec untouched when not an OCX build |
| `packages/cli/src/index.ts` | +85 | lazy OCX handler bindings | low; extra branches only |
| `packages/cli/script/build.ts` | +22 | `--ocx` binary name, defines, target directory | medium; build-only, smoke-tested |
| `packages/cli/package.json` | +2 | workspace dependencies `@opencode/core`, `@opencode/ocx` | low |
| `packages/core/src/models-dev.ts` | +1 | export bundled snapshot text for fallback | low; additive |
| `script/check-greys.ts` | +1/-1 | Windows path normalization | low; fixes false positives |
| `package.json` | scripts + security overrides | dev/build/package entrypoints; `fast-uri`/`hono`/`@hono/node-server` security pins | low |
| `bun.lock` | +17 | workspace links for new package/dependencies | low; exact versions |
| `.gitignore` | +1 | ignore local OCX build output | none |
| `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `LICENSE`, `NOTICE`, `.github/*` | product docs/templates | OCX identity, policies, issue/PR templates | documentation |

No changes were made to the session engine, provider registry, permission evaluation, MCP, LSP, plugin loader, TUI components or server routes.

## New code (OCX-owned)

- `packages/ocx/src/**` — paths, config, SQLite, security, index, memory, quality, models, eval, voice (including pinned whisper.cpp engine download), diagnostics, upstream, update, utilities, tests.
- `packages/cli/src/commands/ocx.ts` — spec adapters.
- `packages/cli/src/commands/handlers/ocx/**` — command handlers.
- `packages/cli/test/ocx-contract.test.ts` — native/OCX command contract.
- `script/ocx-dev.ts`, `script/ocx-package.ts` — dev and release tooling.
- `packaging/**` — installers/uninstallers.
- `docs/**`, `reports/**`, `.github/workflows/ocx-*.yml` — documentation, evidence, CI/release definitions.
- `upstream.lock`, `.ocxsecretignore`.

## Local patch policy

Every upstream-file change is recorded in `docs/upstream/local-patches.md`. The `update` collision is resolved by an environment-gated native mode (`OCX_NATIVE=1`) and covered by a contract test.

## Review conclusion

The diff is additive and scoped to the CLI/product layer, build tooling, documentation and one snapshot export. The largest compatibility risks are the build parameterization and the command-tree condition; both are covered by typechecks and the built-binary native escape test. Upstream runtime engines remain untouched.
