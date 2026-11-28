# OCX Phase 4 — Token Intelligence Seed

- Date: 2026-11-27
- Status: **DONE (core scope)** — production hierarchical selection and token/cache primitives landed; provider-exact tokenizer and model-quality dashboard deferred
- Host build: `b6c328aaf8` (SHA-256 `11957b83cd0923f47fc12a89bee4f07431d4e01198e0e76a9744c42d103266e3`); phase measurements may predate the post-RC index fix
- Audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

## Landed

| Capability | Implementation | Evidence |
| --- | --- | --- |
| Provider token profiles | `overlay/packages/ocx/src/context/tokenizer.ts`; conservative chars/token, code/CJK/Arabic density adjustment | `tokenizer.test.ts` |
| Token ledger | input/output/cached/reasoning/cost/context utilization snapshot | `TokenLedger` tests |
| LRU context cache | generic bounded cache with hit/miss/eviction stats | `ContextCache` tests |
| Hierarchical selection | L1/L2/L3 selection with required-evidence admission and budget packing | `hierarchy.test.ts` |
| Structured compression | objectives/decisions/completed/unresolved/tests/constraints/files plus `unverified` separation | `compression` tests |
| Core cache telemetry | production context cache now LRU with hit/miss/eviction counters and model-aware keys | `contextCacheStats`, core context tests |

## Honest limits

- Token counts remain conservative estimates; no provider tokenizer adapter or
  actual-usage reconciliation is wired into the request path.
- Hierarchical selection/compression are library primitives, not yet called by
  the production core hook.
- There is no token dashboard command yet; no per-task cost data is persisted.
- The existing packed-context baseline measures retrieval sufficiency, not
  model-answer quality.

## Next Phase 4 slices

1. Wire the production context hook to the hierarchical evidence selector.
2. Add provider tokenizer adapters where available and actual usage reconciliation
   from provider responses.
3. Persist per-task token/cost/cache metrics and expose `ocx tokens` /
   `ocx context` diagnostics.
4. Build a fixed full-context vs hierarchical quality suite with model outcomes.
5. Keep tests/security/verification out of every compression decision.
