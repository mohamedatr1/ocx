> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Architecture Audit

## Current process and package map

```mermaid
flowchart TB
  CLI[OCX CLI / TUI<br/>packages/cli] --> ADP[Command + TUI adapters]
  ADP --> SVC[@opencode/ocx services]
  ADP --> UP[Pinned OpenCode host]
  CORE[Upstream core hooks] --> CTX[OCX context/egress/router modules]
  CTX --> DB[(index.db / memory.db)]
  SVC --> DB
  REM[Remote companion<br/>packages/cli/src/remote] --> API[Internal /api/* routes]
  API --> UP
  AND[Android client] -->|signed /v1| REM
```

Evidence:

- `overlay/packages/ocx/src/**` (113 TypeScript files) is the independent
  service layer.
- `overlay/packages/cli/src/**` (46 TypeScript/TSX files) contains the command
  handlers, TUI plugins and remote server.
- `patches/` (0019 files)–`0019` inject the command tree, core plugin, TUI hooks, theme
  and branding.
- `overlay/packages/core/src/plugin/ocx-egress.ts`,
  `ocx-context.ts`, `ocx-project-store.ts` are the core-side adapters.

## Boundary assessment

**Verified:** `@opencode/ocx` has no imports from upstream packages. The import
boundary is checked by `scripts/verify-imports.ts` / `bun run check`.

**Verified coupling hotspots:**

| Hotspot | Mechanism | Risk |
| --- | --- | --- |
| Command registration | Patches 0004/0005/0009/0012–0015 insert handlers into private command maps | Seven chained registration edits; no upstream extension API |
| CLI handler specs | `_run.ts` imports private `Runtime`/`Spec` | Upstream refactor can break every OCX command |
| Core hooks | Patch 0011 unconditionally installs egress/context/router plugin; behavior gated by `OCX_NATIVE` and experimental hooks | Experimental API; silent behavior change risk |
| Context storage | Core adapter reads OCX SQLite schema/root/project keys directly | Duplicated contract; schema drift |
| Remote | Calls `/api/*` internal routes and reads service registration JSON | Version gate checks upstream 2.x, not route schemas |
| TUI | PluginProvider `builtins` injection and composer render-tree assumptions | Private UI API |
| Branding | Logo/theme patches | Native builds can inherit OCX identity if guards regress |

**Not verified:** clean separation of native mode for every behavior. The core
plugin is always imported before its runtime guard; `ocx native` relies on
environment branches. The exact native surface should be tested as a contract.

## Proposed module graph

Keep a **modular monolith** for OCX-owned local domains:

- `ocx-core`: contracts/errors/version.
- `ocx-indexer`: scan, parse, SQLite, incremental jobs.
- `ocx-context`: retrieval, packing, token/cost accounting.
- `ocx-memory`: proposals, validation, lifecycle.
- `ocx-verification`: check execution, evidence, impact.
- `ocx-security`: canonical rules, redaction, policy, audit.
- `ocx-cli`/`ocx-tui`: UX only.
- `ocx-compat-opencode`: the only adapter allowed to import upstream internals
  and call `/api/*`.
- `ocx-remote`: optional process; consumes host capabilities, not internal
  storage.
- `ocx-voice`: local optional engine; no mandatory service.
- `ocx-android`: separate client with protocol fixture.

Do **not** split into nine services. The indexer, context, memory and
verification engines share data and transactions; separate processes would add
latency, migration and crash-consistency costs before there is measured need.
The remote companion already merits process isolation because it has network
exposure and independent lifecycle.

## Decisions required before implementation

1. Is upstream compatibility a permanent adapter package or a temporary bridge?
2. Is native mode a supported product surface or an explicit unsupported escape?
3. Which storage contracts are public (schema version/API) versus private?
4. Is the remote companion allowed to read arbitrary host paths by policy, and
   what approval boundary applies to command templates?
5. Which context evidence is allowed to influence the agent, and how is stale
   evidence invalidated?
6. What is the canonical verification provenance format (commit, diff, command,
   exit code, environment, artifact)?
7. Which platforms receive local voice and remote support in the next release?

## Recommended disposition

- Preserve the overlay/patch pipeline and `@opencode/ocx` service layer.
- Isolate upstream imports behind one adapter package before adding more agents.
- Keep index/context/memory/verification in one modular monolith.
- Keep remote as an optional process with a versioned capability API.
- Do not begin an independent agent runtime until context and verification
  quality are measurable and the upstream adapter is stable.
