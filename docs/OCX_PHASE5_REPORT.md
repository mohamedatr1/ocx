> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 5 — Adaptive Memory Start

- Date: 2026-11-27
- Status: **DONE (core scope)**
- Historical phase build: `414e9610c8`; measurements may predate later fixes
- Audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

## Landed

| Capability | Implementation | Evidence |
| --- | --- | --- |
| Contradiction detection | proposal evaluation flags a same-category/title memory with different content as `review` and returns `conflictOf` | `memory/store.test.ts` |
| Staleness helper | `staleMemories(db, projectId, changedFiles)` returns records whose referenced files changed for human review | memory tests |
| Existing verified workflow | propose/evaluate/compare/approve/reject/apply/expire/export/delete remains | existing memory tests |
| Provenance/confidence/expiry | existing schema retained | memory store |

## Safety behavior

- A possible contradiction is **not** applied automatically; it stays in review
  with a reference to the conflicting memory.
- Staleness is advisory; it does not silently delete or rewrite a memory.
- Secrets are still rejected before proposal/remember/import.
- Existing security policy remains outside memory authority.

## Additional landed

- Migration `memory_revalidations` records status/reason/evidence/timestamp and
  updates the memory verification state transactionally.
- `memoryConflicts` lists same-category/title memories with multiple content
  variants.
- Review-only learning extraction creates success/failure/observation proposals
  with explicit evidence and confidence; it never auto-applies them.
- Tests cover revalidation history, conflict listing and failure proposals.
- Added read-only `memory compare`, proposal expiry/review policy, export v2
  (memories/proposals/revalidations) and explicit revalidation deletion.

## Remaining

1. Semantic retrieval only if measured quality justifies the dependency.
2. Global memory scope, expiry UI and automatic revalidation workflow.
3. Contradiction precision/recall and retrieval usefulness on a fixed fixture.
4. Model-generated assumptions remain review-only; no automatic apply.
