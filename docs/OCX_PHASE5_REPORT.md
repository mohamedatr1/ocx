# OCX Phase 5 — Adaptive Memory Start

- Date: 2026-11-27
- Status: **DONE (core scope)**
- Host build: pending the next build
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

## Next Phase 5 slices

1. Add explicit `memory revalidate`/`memory conflicts` CLI diagnostics.
2. Add revalidation records (reason, checker, timestamp) rather than only
   returning stale IDs.
3. Measure contradiction precision/recall and retrieval usefulness on a fixed
   project fixture.
4. Add adaptive extraction from verified successes/failures with human review.
5. Add semantic retrieval only if measured quality justifies the dependency.
