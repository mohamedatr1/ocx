> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P5 Progress — Memory Validated Learning

Date: 2026-11-28  
Status: **core complete; semantic quality and model-generated assumptions remain out of scope**  
Release source: `0cdf00a24a`; host SHA-256: `bb6dbbf9f926665cab75abb2ba4173303ab90d10324a4f4c282dcf1faa547e37`

## Delivered

- Observe → propose → evaluate → compare → approve → apply:
  - `extractMemoryProposals` and `observeOutcome` remain review-only.
  - `evaluateProposal` checks duplicates, conflicts, confidence, evidence and expiry.
  - `compareProposal` is read-only and scores existing memories and competing
    proposals before approval.
  - `approveProposal` is the only path that writes a verified memory record.
- Provenance, confidence, project scope, expiry and review notes are stored.
- Proposals cannot change behavior until explicit owner approval.
- Deletion removes memory FTS rows and revalidation history.
- Export format v2 includes memories, proposals and revalidations; import accepts
  v1/v2 memory records without overwriting duplicates.
- Secret scanning runs before remembering, proposing, importing and revalidating.

## Acceptance evidence

- `memory/store.test.ts`: 12 pass, including compare, expiry, duplicate,
  conflict, secret, project isolation, export/import and deletion checks.
- `memory/learning.test.ts` and `memory/observe.test.ts`: review-only extraction.
- Compare is deterministic token overlap, not an embedding or model judgment.

## Limits

- There is no global memory scope, expiry UI or automatic revalidation.
- Export includes proposal/revalidation history, but import intentionally applies
  only memory records; proposal history is not replayed.
- No model-generated assumptions are treated as verified facts.
