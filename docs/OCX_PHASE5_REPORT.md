# OCX Phase 5 — Adaptive Memory Start

- Date: 2026-11-27
- Status: **DONE (core scope)**
- Host build: `550deecbd9` (SHA-256 `727f0b2e1de160e6ccb2b1dc0e1d75cde46baa0c40d6548f4add926bdfeeb3b2`); phase measurements may predate the post-RC index fix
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
