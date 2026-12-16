# OCX Engine Architecture — Phase 0 Historical Baseline

> **Historical Baseline (artifact `251b3d9a40`, 2026-11-30).** This snapshot records the Phase 0 engine map and its then-current 22/27-patch integration sets; it is not the OCX 1.0.0 architecture or patch map. Current release: [RELEASE_READINESS.md](../../RELEASE_READINESS.md); current patch map: [docs/upstream/local-patches.md](../upstream/local-patches.md).

Date: 2026-11-30  
Artifact build: `251b3d9a40`  
Exact acceptance: `251b3d9a402b28a8de57f149b0977e085b65dfad`  
Upstream: `4e517ca4987fd57daffef1b47dd16c31c165b114` (`2.4.3`)  
Status: verified baseline map; not a claim that every subsystem is mature.

## 1. Repository and process model

OCX is an overlay on a pinned OpenCode checkout:

- `upstream/` — pinned OpenCode source, treated as upstream-owned.
- `overlay/packages/ocx/` — OCX services and contracts.
- `overlay/packages/cli/` — OCX CLI handlers, TUI plugin, completion, remote.
- `patches/` — 22 upstream integration patches.
- `scripts/` — build, apply, verify, acceptance, benchmark and release tooling.
- `remote/android/` — Android companion.
- `docs/` — architecture, audits, release and UX documents.

`bun run apply` resets the pinned checkout, copies overlay files, applies patches
in order, and writes `.ocx-overlay.json`. `bun run check` verifies separation,
import boundary, patch ownership and version identity.

The compiled `ocx` binary contains the upstream CLI/TUI plus OCX command nodes,
TUI plugins and core hooks. OCX commands run in-process; project tools run as
child processes with argv arrays.

## 2. Entry points and ownership

| Surface | Entry point | State owner | Trust boundary |
| --- | --- | --- | --- |
| CLI command tree | `upstream/packages/cli/src/commands/commands.ts`, `ocx.ts`, handlers | OCX CLI adapter | user argv |
| TUI plugin | `overlay/packages/cli/src/ocx/tui.tsx` | TUI context / editor | terminal input |
| Prompt completion | `overlay/packages/cli/src/ocx/complete/*` | in-memory model + TUI storage | user prompts |
| Index | `overlay/packages/ocx/src/index/*` | index SQLite DB | repository files |
| Memory | `overlay/packages/ocx/src/memory/*` | memory SQLite DB | project content |
| Workflow | `overlay/packages/ocx/src/workflow/*` | workflow JSON + evidence | host/agent |
| Security | `overlay/packages/ocx/src/security/*` | config/audit/backups | local files, network |
| Remote | `overlay/packages/cli/src/remote/*` | remote config/devices/runtime | authenticated devices |
| Voice | `overlay/packages/ocx/src/voice/*` | model/audio files | microphone/audio |
| Models/eval | `overlay/packages/ocx/src/models/*`, `eval/*` | local DB/artifacts | provider catalog |
| Android | `remote/android/` | Android Keystore/preferences | phone/network |

## 3. Subsystem map

### CLI and TUI

- Command specs in `overlay/packages/cli/src/commands/ocx.ts`; handlers in
  `commands/handlers/ocx/`.
- TUI plugin registers `/ocx`, `/voice`, `/pair`, `/complete` and command-family
  shortcuts. `/ocx activity` projects redacted audit/workflow state.
- `scripts/acceptance.ts` is the integration gate; acceptance format v2 records
  HEAD, branch, dirty state, upstream pin, version, command and timestamp.

### Index

- `builder.ts`: discovery, ignore/private-root filtering, bounded 16-way reads,
  parse-on-read, hashing, symbol/import/ref/call/FTS writes, test links.
- `activation.ts`: full rebuild in temporary DB, `VACUUM INTO` snapshot,
  `quick_check`/completion validation, `.previous` generation and recovery.
- `store.ts`/`query.ts`: schema, projects, search, symbols, impact, explain.
- Full builds use MEMORY journal only in the temporary DB; WAL restored after.
- Incremental updates remain WAL.

### Memory

- Separate `memory.db`, project-scoped, FTS5, proposal/revalidation tables.
- Proposal lifecycle: observe → propose → evaluate → compare → approve/reject →
  apply. Proposal rows never enter retrieval before approval.
- Secret scanning before persist/import/revalidation.
- Export v2 includes memories/proposals/revalidations; deletion removes FTS and
  revalidation history.

### Workflow

- `state.ts`: phase/checkpoint/evidence/review/ownership state.
- `runner.ts`: versioned AgentAdapter, bounded attempts, cancellation,
  no-progress stop, checkpoint status.
- CLI/TUI expose start/list/status/checkpoint/done/integrate/cancel/resume and
  approved external `workflow run`.
- No Git worktree or parallel-agent isolation.

### Security

- `secrets.ts`, `redact.ts`, `audit-log.ts`, `deps.ts`, `profile.ts`,
  `sandbox.ts`, `server.ts`, `dependency-policy.ts`.
- Remote capability matrix is method-aware; `files` cannot delete; command
  execution requires `command.execute` + `shell.exec`.
- Project filesystem is default; host mode explicit; previews use no-follow and
  realpath checks.
- No OS sandbox.

### Remote

- `server.ts`, `auth.ts`, `capabilities.ts`, `store.ts`, `tunnel.ts`.
- ECDSA P-256 signed requests, nonce cache, scoped/capability checks, pairing
  lifecycle, revocation, rate/body/SSE limits, audit.
- Android app consumes `/v1`; physical validation absent.

### Voice, completion, models

- Voice: capture adapters, WAV conversion, VAD, whisper.cpp, cleanup, optional
  polish; models are checksum-pinned.
- Completion: local predictors over prompt history and bundled priors; no
  network calls.
- Models: catalog/router/benchmark/eval; routing is explicit and off by default.

## 4. Persistent state

| Store | Location | Owner |
| --- | --- | --- |
| Index | `<data>/index.db` + WAL/temp/previous | index |
| Memory | `<data>/memory.db` | memory |
| Workflows | `<state>/workflows/*.json` | workflow |
| Remote config/devices/runtime | `<state>/remote/*` | remote |
| Audit | `<log>/security.jsonl` | security |
| Config | `<config>/ocx.jsonc` | config |
| Voice/models | `<data>/models`, `<data>/voice` | voice |
| Android | Keystore + app prefs | Android |

## 5. Execution lifecycle

1. CLI/TUI parses user intent and selects an upstream session or OCX command.
2. Index/memory/context sources are labeled untrusted data.
3. Upstream core runs the agent/provider loop.
4. OCX tools execute through upstream permission policy plus OCX boundaries.
5. Workflow state records checkpoints/evidence; `workflow done` requires current
   tree evidence and approved review.
6. Verification runs project-aware checks (where implemented) and records
   evidence.
7. Remote requests are authenticated, scoped and capability-checked before
   dispatch.

## 6. Trust boundaries

- **Repository/tool/remote content:** untrusted data; never policy.
- **User:** approving destructive operations, memory approval, external agent runs.
- **Host:** config, signing keys, databases, process execution.
- **Remote device:** signed identity, policy-scoped capabilities.
- **Provider:** receives only bounded context; secrets redacted before egress.
- **Release artifacts:** project-local signing key, not an independent identity.

## 7. Dependency direction

`cli → ocx → upstream schema/util/core adapters`. `overlay/packages/ocx` must not
import CLI/server/core internals; `verify-imports` enforces this. The CLI uses
the core models-dev snapshot as a local fallback; that is an adapter dependency,
not an OCX service dependency.

## 8. Tests and evidence

- 270 OCX tests; 24+ index tests; 10-phase SIGKILL harness; runtime isolation tests.
- Acceptance: 9 checks; Android skipped locally, Android companion PASS in hosted CI.
- `bun run check`: 27 patches, separation/imports/identity.
- Release: six artifacts verified against source `251b3d9a40`; hosted six-target build PASS.
- Hosted CI: run `46527195985`, 9/9 jobs.

## 9. Architectural gaps

- No structured task graph/planner; workflow is phase/checkpoint oriented.
- No OS sandbox; capabilities are application-level.
- Bundled-artifact dependency graph exists per target; review of every license remains open.
- No real external production agent integration.
- Full-rebuild disk-full/kill-at-every-fsync injection incomplete.
- Large 10k/50k repository fixtures not established.
- Direct egress uses DNS-to-socket pinning; proxy environments are fail-closed. Not every possible egress path is centrally enforced.
- Android release APK/AAB were rebuilt and v2-verified; physical device/cellular execution remains absent.
