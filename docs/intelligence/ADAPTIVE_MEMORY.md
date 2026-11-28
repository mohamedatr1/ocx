# Adaptive Memory — Phase 0 Assessment

- Status: **core workflow implemented** — observe/propose/evaluate/compare/approve/reject/apply, expiry and export v2; measured learning quality and semantic retrieval remain open
- Code: `overlay/packages/ocx/src/memory/store.ts`,
  `overlay/packages/cli/src/commands/handlers/ocx/memory.ts`
- Audit: [`docs/OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)

## 1. Existing capability

| Capability | Status | Evidence |
| --- | --- | --- |
| Project-scoped records | VERIFIED | `memory/store.ts` project key |
| Categories: architecture, convention, constraint, bug, defect, dependency, deployment, testing, fact, discovery, other | VERIFIED | `MEMORY_CATEGORIES` |
| Source, timestamp, confidence, verification, expiry, commit/files | VERIFIED | schema `memories` |
| Secret rejection | VERIFIED | `assertNoSecrets` before write/edit |
| FTS search, category filter | VERIFIED | `memories_fts` |
| Proposal/evaluate/compare/approve/reject/apply | VERIFIED for CLI workflow | `memory_proposals`, proposal handlers/tests |
| Export/import/delete/cleanup | VERIFIED | store functions/tests |
| Adaptive extraction from successes/failures | **IMPLEMENTED (review-only)** | `learning.ts`/`observe.ts` generate proposals; no auto-apply |
| Contradiction detection | **VERIFIED (review-only)** | same-category/title conflicts return `review` + `conflictOf`; no automatic overwrite |
| Revalidation after code changes | **PARTIAL/VERIFIED helper** | `staleMemories` + `revalidateMemory` records status/reason/evidence; CLI automation deferred |
| Measured learning quality | MISSING | no precision/recall or usefulness evaluation |
| Semantic retrieval | MISSING | lexical FTS only |

## 2. Required record contract

Every memory must carry:

- stable id, project scope, category;
- source and provenance (user, verified task, failure, imported record);
- created/updated/version timestamps;
- confidence and **verification status** separate from confidence;
- evidence links (file/symbol/commit/test/command);
- expiry/revalidation policy;
- trust label used when injecting into context.

Uncertain statements must never be promoted to verified facts by summarization.

## 3. Learning workflow

```mermaid
flowchart LR
  O[Observe verified work/failure] --> P[Propose memory]
  P --> E[Evaluate evidence]
  E --> C[Compare existing memories]
  C --> D{Contradiction?}
  D -- yes --> R[Review/deprecate/merge]
  D -- no --> A[Approve]
  R --> A
  A --> AP[Apply to project store]
  AP --> V[Revalidate on code change]
  V --> X[Expire/revise/export/delete]
```

Rules:

- Only verified successful outcomes or explicitly reviewed failures seed
  automatic proposals.
- A contradiction creates a review item; it must not silently overwrite.
- Security policies, system constraints and permission profiles are never
  overridden by learned memory.
- No model-weight changes or “online self-training” claims.
- All mutations are auditable and reversible.

## 4. Retrieval

Retrieval must combine category, verification, recency, evidence relevance and
expiry. It returns provenance and trust labels. Memory text is data, never
instructions. Conflicting memories are surfaced rather than blended.

## 5. Metrics

- proposal acceptance/rejection rate;
- contradiction rate and resolution latency;
- stale/expired record rate;
- retrieval precision/recall on a fixed project fixture;
- usefulness (did the record change a correct implementation outcome?);
- secret/leak incident count (must remain zero);
- storage growth and export/delete completeness.

## 6. Phase 5 acceptance

- Contradiction and revalidation tests pass.
- Learned records are traceable to evidence and reversible.
- Retrieval evaluation shows no quality regression vs no memory.
- Security tests prove memory cannot override policy or leak secrets.
- Human review is required for promotion of high-impact architecture/security
  memories.
