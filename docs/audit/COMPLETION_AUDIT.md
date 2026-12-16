> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** INTERNAL VALIDATION READY; artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests. External gates remain blocked. See `docs/engineering/OCX_FINAL_REVIEW.md`.

# Completion audit (2026-11-27)

This audit corrects the prior optimistic task accounting. The repository has
substantial working code and evidence, but several roadmap items were marked
complete when only a standalone module, a document, or a synthetic benchmark
existed. Those items are **not** production-complete.

**Tracker: 64/69 complete, 5 open: 0 engineering and 5 externally blocked.**

> Phase 0 evolution audit (2026-11-27) reopened P0/P1 engineering defects after
> this count was recorded, including remote command authorization, production
> context symbol retrieval, watch deletion handling and large-repository resource
> bounds. See [`../OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md) and
> [`../OCX_MASTER_TRACKER.md`](../OCX_MASTER_TRACKER.md). The count is not a
> production-readiness claim.

Status vocabulary follows `docs/audit/IMPLEMENTATION_INVENTORY.md`:
**verified**, **partial**, **not implemented**, **blocked**.

## What is genuinely verified

| Area | Evidence |
| --- | --- |
| Prompt completion | TUI/CLI completion tests pass; signed host includes the plugin. |
| Remote security fundamentals | Pairing proof binding, device expiry, atomic records, scoped routes, bounded bodies/streams, revocation, emulator pairing/recovery test. |
| Provider egress | Core HTTP/WS redaction plugin and system trust boundary are registered and tested; body-signed requests are skipped. |
| Release identity | `version.json`, `verify:identity`, contract fixture, ADRs, signed APK/AAB, checksums. |
| Index/memory basics | SQLite FTS, symbols/imports/refs, AST-backed JS/TS calls, persisted test links, impact query, memory CRUD/export/import/delete, private-root exclusion. |
| Context packing | 10-task packed-vs-full baseline: 454 full tokens, 80-token budget, 9/10 required files retained. |
| Quality baseline | `bun run acceptance`, benchmark and context baseline JSON. |

## Overstated or incomplete items

| Item | Actual state | Gap |
| --- | --- | --- |
| Context retrieval integration | **Verified (integrated)** | Core context hook queries project-scoped index/memory evidence, labels it untrusted and caches by database mtimes; provider-aware character/token estimates, model-priced input cost and model/price cache keys are integrated. Exact provider tokenizers and model-answer quality remain unmeasured. |
| Context compression/cache | **Partial** | Deterministic packer, provider-aware character/token estimates, model-priced cost and model/mtime cache keys exist; baseline measures retrieval sufficiency, not model-answer quality. |
| Adaptive router | **Partial** | Explicit policy is consumed by the primary model-resolve hook and can require a benchmark success threshold; automatic `models.autoSwitch`/task classification remains open. |
| Durable workflow | **Partial** | CLI/TUI start/checkpoint/done/integrate/cancel/resume, ownership rejection and result artifacts are tested; integration with the actual agent runner remains open. |
| AST/test index | **Verified for JS/TS; partial elsewhere** | `@babel/parser` extracts call edges; `call_edges` and persisted `test_links` tables exist; non-JS/TS languages retain heuristic extraction, and test links use file convention/imports rather than coverage. |
| Large-repository performance | **Partial** | Synthetic 1,000-file benchmark passes; a real pinned-upstream cold build completed in 233.9s for 8,775 files/179,693 symbols. Changed-path watch avoids idle rescans; cold/warm idle-RAM and low-resource measurements remain open. |
| Memory validated learning | **Partial** | Proposal/evaluate/compare/approve/apply/reject workflow is implemented and tested; automatic observation signals and richer evaluation remain open. |
| Capability model | **Partial** | Explicit project/session/fs/diff/approval/model capabilities are enforced server-side with a deny-by-default matrix; per-device grants and shell/network routes remain open. |
| Sandbox | **Blocked** | No OS backend; docs correctly avoid a sandbox claim. |
| Voice corpus | **Partial** | Reproducible TTS references, but no human-verified Arabic/Algerian/code-switch corpus. |
| Physical Android | **Blocked** | Emulator substitute passed pairing/recovery/revocation; no physical phone or cellular run. |
| CI evidence | **Pass** | GitHub Actions run `46527195985`, 9/9 jobs at `4b9aaacf19`; hosted six-target build `46520462724`. Local acceptance also passes; Android is skipped locally but the Android companion passes in hosted CI. |
| Public release trust | **Partial** | Project-local signing key; no public key channel, revocation service, or trademark check. |
| Independent review | **Blocked** | Gates are recorded, but no independent human security/speech review exists. |

## Consequence

The tracker is **64/69 complete with 5 open tasks**, all externally blocked;
no engineering task remains open. This is not a production certification. Do
not report the product as production-ready or fully audited. The authoritative
plan is `docs/PLAN_MISSION.md`; release scope is `docs/RELEASE_SCOPE.md`.


> **Status note (2026-11-28):** Historical completion audit; the 64/69 external-gate count is retained for continuity. See `reports/FINAL_REPORT.md` and `engineering/audit/` for current P2–P8 status.

