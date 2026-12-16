> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 4 — Token Intelligence Seed

- Date: 2026-11-27
- Status: **DONE (core scope)** — production hierarchical selection and token/cache primitives landed; provider-exact tokenizer and model-quality dashboard deferred
- Historical phase build: `414e9610c8`; measurements may predate later fixes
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
