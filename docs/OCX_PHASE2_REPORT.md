> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 2 — Independent Core Boundary

- Date: 2026-11-27
- Status: **DONE for the boundary slice**; full upstream removal is a later migration, not a current claim
- Host build: `414e9610c8` (historical phase build)
- Audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

- Historical phase source: `414e9610c8`; measurements/build ids below are historical Phase snapshots.
## Landed

| Boundary | Implementation | Evidence |
| --- | --- | --- |
| Product contracts | `overlay/packages/ocx/src/ports/contracts.ts` defines versioned Context/Index/Memory/Router/Security/Workflow ports | `src/ports/contracts.test.ts`, `OCX_PORT_VERSION` |
| Service import gate | `scripts/verify-imports.ts` fails if `@opencode/ocx` imports upstream/private packages | included in `bun run check`; `OCX service import boundary passed` |
| Core project-store adapter | `packages/core/src/plugin/ocx-project-store.ts` owns path/project-key/SQLite read logic for the upstream hook | core context tests (symbol line + subdirectory root) |
| Context hook | `ocx-context.ts` is now a cache/format/cost layer over the project-store adapter | core context/egress tests |
| Upstream HTTP adapter | `packages/cli/src/remote/upstream-api.ts` centralizes remote `/api/*` JSON/raw/SSE calls | `REMOTE_UPSTREAM_API_VERSION`, remote contract tests |
| Native/OCX boundary | `OCX_NATIVE=1` skips core hooks/OCX TUI plugins and restores `/pair` + upstream logo | native guard docs/tests |

## Boundary decision

CLI handlers, TUI plugins and the core hook are host adapters because the pinned
OpenCode has no public extension API for those surfaces. They are the **only**
places allowed to touch upstream internals; the `@opencode/ocx` service package
remains upstream-free and is enforced by `verify:imports`.

Full extraction of CLI handler registration into an optional compatibility
package remains future work. It is not represented as complete.

## Remaining Phase 2 follow-up

- Replace remaining upstream `/api/*` route literals with typed methods on
  `RemoteUpstreamApi` and add a drift fixture.
- Move CLI command registration behind a single host extension boundary.
- Remove direct SQL/path assumptions from any future core-facing adapter.

## Next

Phase 3 starts with index phase instrumentation
(`phasesMs`: enumerate/read/parse/transaction/refs/test-links) and measured
optimization against the 339 s / 1.2 GiB loaded-host baseline.
