> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Upstream and Independence Audit

## Verified baseline

- `upstream.lock` pins OpenCode `2.4.1` at
  `6f0514052a3c859894ad01bb14cc14dda1e44b96`.
- `git -C upstream log -1` confirms that commit as the checkout HEAD.
- The upstream working tree is intentionally dirty after overlay application:
  17 modified tracked files and the untracked OCX command directory.
- `patches/` contains 19 patch files; `git -C upstream diff --stat` reports 261
  insertions and 49 deletions across 17 files (excluding untracked overlay
  files).
- `version.json`, `upstream.lock`, Android source and protocol identity agree
  according to `bun run check`.

## Inherited vs modified vs OCX-specific

| Category | Examples | Evidence |
| --- | --- | --- |
| Inherited upstream | Agent/session/provider engines, tools, MCP, permissions, LSP, TUI runtime, OpenCode server | pinned `upstream/`; `docs/architecture.md` |
| Modified upstream | CLI command tree, TUI plugin provider, logo/title/keybind/theme, core plugin registration, models snapshot, greys check | patches 0001–0019 |
| OCX-specific | `@opencode/ocx` services, OCX CLI handlers, prompt completion, local index/memory/context, quality gate, security scanners, model recommendation, voice pipeline, remote companion, Android client | overlay source and tests |

## Maintenance-cost hotspots

1. **Registration chain.** Patches 0004/0005 create the OCX handler map; later
   patches add command families. A single upstream handler-map refactor can
   require several patch edits.
2. **Private framework imports.** `_run.ts` imports `Runtime` and `Spec`; model
   commands import upstream client/core snapshot.
3. **Core plugin injection.** Patch 0011 installs the egress plugin
   unconditionally; behavioral opt-out is an environment check, not a stable
   extension contract.
4. **TUI builtins injection.** Patch 0006/0010 adds `builtins` to PluginProvider
   and renames the native `/pair` slash command. The prompt-completion plugin
   assumes composer render-tree details.
5. **Remote internal API.** The remote server depends on `/api/session`,
   `/api/event`, `/api/fs/*`, `/api/vcs/*`, `/api/permission/*` and service
   registration layout. The compatibility gate does not validate payload
   schemas; contract fixtures cover only the companion protocol, not every
   upstream response.
6. **Direct SQLite context.** Core reads index/memory schemas and project keys
   directly rather than through a versioned OCX API.

## Independence verdict

**Partial.** The service layer is genuinely independent, but the executable and
TUI are still OCX-patched OpenCode. The architecture supports an adapter-based
transition if upstream imports are isolated; it does not yet support a
standalone runtime without significant new engine work.

## Native mode

`OCX_NATIVE=1` removes OCX commands, restores the native `update` alias and
restores the upstream `/pair` slash; the core plugin and branding patches remain
in the binary, with runtime guards. No comprehensive native-mode regression
suite was found. Treat native mode as **partial/unsupported** until a behavioral
matrix passes.

## Recommendation

- Create one `ocx-compat-opencode` package/module with all upstream imports and
  `/api/*` calls.
- Replace registration patches with a single host extension point if upstream
  offers one; until then, keep patches small and tested.
- Version every upstream response shape used by remote/context and add fixtures.
- Preserve the pinned-overlay strategy; do not fork engines wholesale.
