# OCX Independent Architecture — Historical Baseline

> **Historical Baseline — not current OCX 1.0.0 architecture or status.** This Phase 0/2 migration seed records the early patch map (16 patches), boundaries and adapter gaps at the time of writing. The authoritative current release record is [RELEASE_READINESS.md](../../RELEASE_READINESS.md); current patch ownership is [docs/upstream/local-patches.md](../upstream/local-patches.md) (31 patches for 1.0.0).

- Status: Historical Baseline — Phase 2 seed at time of writing; adapters not yet migrated. Not current 1.0.0 status.
- Contracts: `overlay/packages/ocx/src/ports/contracts.ts`
- Baseline: commit `08820fc3bb`, OCX `1.0.0-rc.1`, OpenCode `2.4.3`
- Related audit: [`docs/OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)
- Migration sequence: [`OCX_MIGRATION_PLAN.md`](OCX_MIGRATION_PLAN.md)

## 1. Goal

OpenCode should become one host engine behind a compatibility adapter, not the
architectural center of OCX. OCX must keep its current working features during
the transition and must not rewrite the upstream agent/session/provider engines.

## 2. Boundary at time of writing (Phase 0 baseline)

```mermaid
flowchart LR
  subgraph Upstream[Pinned OpenCode 2.4.3]
    CLI[CLI command tree]
    TUI[TUI host]
    CORE[Core session/provider hooks]
    API[/api/* server/]
  end
  subgraph Patches[16 reviewable patches]
    P[command registration / TUI / core / logo]
  end
  subgraph OCX[OCX-owned code]
    SVC["@opencode/ocx services"]
    ADP[CLI handlers + TUI plugins]
    REM[Remote service + Android client]
    DB[(index.db / memory.db)]
  end
  CLI --- P
  TUI --- P
  CORE --- P
  P --> ADP
  ADP --> SVC
  REM --> API
  CORE --> DB
  SVC --> DB
```

Verified: `@opencode/ocx` has no upstream imports. The adapters do: CLI handler
specs use private upstream `Runtime`/`Spec`, TUI plugins use the upstream host
plugin context, the core plugin uses experimental hooks, and remote consumes
internal `/api/*` routes plus the upstream service-file format.

### Current coupling hotspots

| Hotspot | Current mechanism | Risk |
| --- | --- | --- |
| Commands | patches 0004/0005 + registration patches 0009/0012–0015 | 7 chained patches; no extension API |
| TUI plugin and `/pair` | patch 0006/0010, injected plugin array | global slash namespace; native `/pair` lost |
| Prompt completion | TUI composer render-tree traversal | internal composer assumptions; no a11y API |
| Core hooks | patch 0011 + experimental hooks | native builds receive OCX behavior |
| Context storage | core reads OCX SQLite directly | duplicated path/project/schema contracts |
| Remote | internal `/api/*` + service JSON | unversioned patch-level break risk |
| Branding | shared logo patch | OCX logo leaks into native builds |

## 3. Target module graph

```mermaid
flowchart TB
  CLI[OCX CLI] --> ORCH[OCX Workflow Orchestrator]
  TUI[OCX TUI] --> ORCH
  TUI --> UX[OCX UX/State]
  ORCH --> CTX[OCX Context Engine]
  ORCH --> EXEC[OCX Execution Engine]
  ORCH --> SEC[OCX Security Engine]
  ORCH --> MEM[OCX Memory System]
  ORCH --> ROUTE[OCX Model Router]
  CTX --> IDX[OCX Indexer]
  CTX --> MEM
  EXEC --> IDX
  EXEC --> SEC
  ROUTE --> PROV[OCX Provider Adapters]
  SEC --> PROV
  IDX --> STORE[(Project store)]
  MEM --> STORE
  ORCH --> COMPAT[OpenCode Compatibility Adapter]
  COMPAT --> UP[OpenCode 2.4.3 host]
  PROV --> UP
```

### Ownership rules

- `ocx-core`: product contracts, domain types, errors, versioning. No upstream
  imports, no CLI/TUI imports.
- `ocx-intelligence`: context selection/packing, summaries, token accounting,
  retrieval ranking, quality evaluation. No direct provider calls.
- `ocx-indexer`: scanning, AST/symbol/call/test/dependency indexing, change
  detection, bounded jobs, cancellation, SQLite migrations.
- `ocx-memory`: lifecycle, provenance, contradiction detection, revalidation,
  export/delete, retrieval.
- `ocx-security`: canonical secret rules, egress redaction, permission profiles,
  approval policy, audit events, path/process policy.
- `ocx-router`: capability registry, benchmark history, policy evaluation,
  fallback, explanations.
- `ocx-execution`: plan/implement/test/review/secure/verify/deliver phases,
  checkpoints, tool boundaries, artifact evidence.
- `ocx-provider`: provider adapters and token/usage reconciliation.
- `ocx-cli` / `ocx-tui`: primary UX; no SQLite or upstream internals.
- `ocx-remote`: signed remote protocol; consumes host capability APIs only.
- `ocx-compat-opencode`: the only place allowed to import upstream internals,
  patch files or call `/api/*`.

## 4. Stable contracts

These are phase-1 proposals; none are implemented yet. They must be versioned
and covered by contract tests before relocation.

### `OcxContextPort` (v1)

`resolve({ root, projectId, query, provider, budget, evidenceLevel }) -> { text,
references, tokens, cacheKey, provenance, truncated }`

- Normalizes root to the git top-level consistently with the indexer.
- Reads through a versioned project-store API, never raw FTS from core.
- Returns schema version and rejects incompatible/missing databases explicitly.
- Cache key includes content hashes/schema version/index generation, not only
  main-file mtime.
- Never returns secrets or private-root data.

### `OcxIndexPort` (v1)

`build/update/watch({ root, mode, signal, limits }) -> JobHandle`

- Emits progress phases: enumerate, stat, read, hash, parse, write, refs,
  tests, optimize.
- Supports bounded workers, byte caps, backpressure and cancellation.
- Deletions, renames and ignored files have explicit semantics.
- Benchmarks must run against a temp data root and clean up deterministically.

### `OcxMemoryPort` (v1)

`propose/evaluate/compare/approve/apply/reject/expire/revalidate/export/delete`

- Every item has source, timestamp, project, confidence, verification, version,
  expiry, provenance and trust label.
- Contradictions are surfaced, not overwritten.
- No auto-application that can override security policy.

### `OcxRouterPort` (v1)

`decide({ task, constraints, history, policy }) -> { primary, fallback,
capabilities, explanation, limitations }`

- Historical measured performance is an input; missing benchmarks do not count
  as success.
- Model switches preserve task continuity and never silently downgrade security.
- Provider health/errors are explicit.

### `OcxSecurityPort` (v1)

`redact`, `scan`, `decideApproval`, `audit`

- One canonical secret-rule registry used by scanner, egress, logs and remote
  previews.
- Egress unsupported body/encoding cases fail closed or are explicitly allowed
  by provider policy.
- Every remote file read/command/approval emits an audit event.

### `OcxWorkflowPort` (v1)

`create/start/checkpoint/verify/review/complete/cancel/resume`

- Durable checkpoints and result artifacts.
- Tool execution through approval/capability boundaries.
- Verification evidence required before “done”.
- No uncontrolled background workers.

## 5. Compatibility strategy

1. Keep the pinned upstream checkout and patch series during the transition.
2. Add a **native guard** at build time: OCX branding/plugins/hooks are disabled
   in a native build, or native compatibility is explicitly dropped.
3. Introduce `ocx-compat-opencode` as the only upstream-facing package; adapters
   call stable OCX ports.
4. Move remote `/api/*` shapes behind a versioned adapter with fixture tests
   that fail on undocumented changes.
5. Replace command-registration patches with one host extension point if
   upstream provides one; until then, keep registration patches isolated.
6. Do not move storage paths or rename packages without a migration/alias.

## 6. Remaining upstream dependencies (Phase 1 exit criteria)

The following must remain explicitly listed and covered by adapter tests:

- command tree and handler registry;
- TUI plugin provider, slash namespace, composer renderer;
- core session hooks for context/generate/compaction and HTTP/WS;
- model resolution hook and model catalog snapshot;
- upstream `/api/*` session/project/config/event routes;
- upstream service file/layout/auth;
- shared logo/theme extension point (or a guarded replacement).

OCX-owned modules must never import these directly after Phase 1.

## 7. Non-goals for the migration

- Rewriting the upstream agent/session/provider engines.
- Forking upstream packages wholesale to avoid adapters.
- A big-bang storage or package rename.
- Claiming sandbox isolation without an OS backend.
- A mandatory GUI/cloud service.
