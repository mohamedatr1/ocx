# OCX Token Intelligence — Phase 0 Assessment

- Status: **core primitives implemented** — token profiles, ledger, LRU cache, hierarchical selection and compression; provider-exact tokenizer, usage reconciliation and model-quality dashboard remain deferred
- Audit: [`docs/OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)
- Related: `docs/architecture/CONTEXT.md`, `overlay/packages/ocx/src/context/pack.ts`,
  `overlay/packages/core/src/plugin/ocx-context.ts`

## 1. Current reality

The repository contains two different context systems:

1. **Production hook:** `contextFromDatabases` in the core plugin opens
   `index.db`/`memory.db` directly, queries FTS, caps 6 files / 8 symbols /
   4 memories and injects the result into the system prompt.
2. **Benchmark/library packer:** `packContext`/`retrieveContext` ranks, dedupes
   and packs candidates. It is used by tests and benchmark scripts, not by the
   production hook.

The production symbol-query defect described in the Phase 0 snapshot was
remediated: the production context joins real symbol/file rows and returns line
evidence. The Phase 0 snapshot below is retained as historical assessment.

Other historical limits:

- chars/4 (or provider-profile) estimates; no provider tokenizer.
- cache key uses main DB mtime; WAL writes may change only `index.db-wal`.
- root hashing differs between core and index/memory (subdirectory sessions).
- no cache hit/miss or actual usage metrics.
- no context-expansion request path; truncation can cut evidence mid-item.
- project memory retrieval is lexical FTS only.
- the 10-task baseline measures file retrieval, not model answer quality.

## 2. Required production contract

One `OcxContextPort` must serve both production and benchmarks:

```ts
resolve({
  root, projectId, query, provider, budget, evidenceLevel,
}): {
  text, references, provenance, tokens, cacheKey,
  truncated, omitted, version
}
```

Rules:

- Root normalized to the same git top-level as the indexer.
- Schema/version checked explicitly; incompatible DB yields an actionable error
  (or no context), never a swallowed exception.
- Evidence is labeled as untrusted data; instructions are separate.
- No secret/private-root content leaves the local process.
- Cache key covers project, query, provider/model, evidence generation/content
  hashes, budget and schema/version; WAL-safe.
- Truncation is whole-item/evidence-aware, not a raw byte cut.

## 3. Hierarchical context

| Level | Content | Trigger |
| --- | --- | --- |
| L1 | Project/architecture summary, conventions, entry points, dependencies | start of task |
| L2 | Relevant modules/files, symbols, tests, recent changes | task-specific query |
| L3 | Exact code, signatures, test outcomes, required evidence | when L1/L2 insufficient |

Expansion must be evidence-driven (missing symbol, failing test, call graph edge)
and never omit tests/security/verification to satisfy a budget.

## 4. Retrieval and ranking (proposed)

Inputs: lexical FTS, symbol names, imports/dependencies, call/test edges,
changed files, memory, task text, file/code recency and verification status.
Deduplicate normalized content; rank whole evidence units; preserve references.
Semantic retrieval is not present and should only be added with a measured
quality/latency justification.

## 5. Token accounting

| Current | Target |
| --- | --- |
| chars/4 | provider/model tokenizer adapter when available |
| provider profile 3.6/4.0 | calibrated fallback with explicit uncertainty |
| no actual usage | reconcile provider usage per request |
| no cost breakdown | input/output/cached/cost per task |
| no budget telemetry | context utilization, omitted evidence, cache hit rate |

Never present an estimate as exact. The adaptive budget should consider task
complexity, risk, model context window, relevant code volume, prior outcomes and
required verification depth.

## 6. Conversation compression

When implemented, a session summary must separate verified facts from
hypotheses and retain links to original evidence:

- objective, constraints, decisions, completed work, unresolved issues;
- changed files, commands/tests and exit codes;
- verified outcomes vs uncertain statements;
- security/risk decisions and approvals;
- references to original messages/files.

Compression must not silently turn an unverified claim into a fact.

## 7. Evaluation suite (gate)

Fixed tasks with model/provider/temperature recorded; compare:

- full context vs packed vs hierarchical;
- answer/code/test correctness, not only retrieval recall;
- tokens, cost, latency, cache hits, context utilization;
- security/verification checks retained;
- failure cases: missing symbol, stale index, subdirectory root, WAL update.

The current synthetic fixtures are useful for regression mechanics only. They
are not evidence of task quality.

## 8. Phase 4 acceptance

- Production path == benchmarked path.
- Symbol and memory evidence present; broken-schema test fails loudly.
- Cache invalidation proven under WAL and index updates.
- P50/P95 token/cost/latency recorded by provider/model.
- No measured task-quality regression while tokens fall.
- Token dashboard exposes the six required metrics.
