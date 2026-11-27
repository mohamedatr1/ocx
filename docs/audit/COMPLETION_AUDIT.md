# Completion audit (2026-11-27)

This audit corrects the prior optimistic task accounting. The repository has
substantial working code and evidence, but several roadmap items were marked
complete when only a standalone module, a document, or a synthetic benchmark
existed. Those items are **not** production-complete.

**Tracker: 60/69 complete, 9 open: 4 engineering and 5 externally blocked.**

Status vocabulary follows `docs/audit/IMPLEMENTATION_INVENTORY.md`:
**verified**, **partial**, **not implemented**, **blocked**.

## What is genuinely verified

| Area | Evidence |
| --- | --- |
| Prompt completion | TUI/CLI completion tests pass; signed host includes the plugin. |
| Remote security fundamentals | Pairing proof binding, device expiry, atomic records, scoped routes, bounded bodies/streams, revocation, emulator pairing/recovery test. |
| Provider egress | Core HTTP/WS redaction plugin and system trust boundary are registered and tested; body-signed requests are skipped. |
| Release identity | `version.json`, `verify:identity`, contract fixture, ADRs, signed APK/AAB, checksums. |
| Index/memory basics | SQLite FTS, symbols/imports/refs, impact query, memory CRUD/export/import/delete, private-root exclusion. |
| Quality baseline | `bun run acceptance`, benchmark and context baseline JSON. |

## Overstated or incomplete items

| Item | Actual state | Gap |
| --- | --- | --- |
| Context retrieval integration | **Verified (integrated)** | Core context hook now queries project-scoped index/memory evidence, labels it untrusted and caches by database mtimes; provider-aware character/token estimates and model-version cache keys are integrated; exact tokenizer/cost and task-quality comparison remain open. |
| Context compression/cache | **Partial** | Deterministic packer, provider-aware character/token estimates and model/mtime cache keys exist; exact tokenizer/cost and task-quality comparison remain open. |
| Adaptive router | **Partial** | Explicit policy is consumed by the primary model-resolve hook and can require a benchmark success threshold; automatic `models.autoSwitch`/task classification remains open. |
| Durable workflow | **Partial** | CLI/TUI start/checkpoint/done/integrate/cancel/resume, ownership rejection and result artifacts are tested; integration with the actual agent runner remains open. |
| AST/test index | **Partial** | Heuristic symbol extraction; no AST parser, call graph, or persisted test-to-code table. |
| Large-repository performance | **Partial** | Synthetic 1,000-file benchmark passes; a real pinned-upstream index build completed in 233.9s for 8,775 files/179,693 symbols. Cold/warm idle-RAM and low-resource measurements remain open. |
| Memory validated learning | **Partial** | Proposal/evaluate/compare/approve/apply/reject workflow is implemented and tested; automatic observation signals and richer evaluation remain open. |
| Capability model | **Partial** | Explicit project/session/fs/diff/approval/model capabilities are enforced server-side with a deny-by-default matrix; per-device grants and shell/network routes remain open. |
| Sandbox | **Blocked** | No OS backend; docs correctly avoid a sandbox claim. |
| Voice corpus | **Partial** | Reproducible TTS references, but no human-verified Arabic/Algerian/code-switch corpus. |
| Physical Android | **Blocked** | Emulator substitute passed pairing/recovery/revocation; no physical phone or cellular run. |
| CI evidence | **Partial** | Workflow definitions exist; no GitHub-hosted run in this environment, no six-target native run. |
| Public release trust | **Partial** | Project-local signing key; no public key channel, revocation service, or trademark check. |
| Independent review | **Blocked** | Gates are recorded, but no independent human security/speech review exists. |

## Consequence

The tracker is **60/69 complete with 9 open tasks**, not a production
certification. Do not report the product as production-ready or fully audited.
The authoritative plan is `docs/PLAN_MISSION.md`; release scope is
`docs/RELEASE_SCOPE.md`.
