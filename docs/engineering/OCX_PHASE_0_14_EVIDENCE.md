> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-12-01):** artifact build `251b3d9a40`, exact acceptance `251b3d9a40`, host SHA-256 `1dbce860…`; hosted CI `46527195985` passed before the profile-import feature; its rerun failed at runner startup; hosted six-target build `46520462724` predates the feature. The values below are the historical Phase 0–14 baseline.

# OCX Phase 0–14 Implementation Evidence

Date: 2026-11-30  
Release candidate: `1.0.0-rc.1` (OpenCode `2.4.1` pinned)  
Historical baseline artifact build: `7a12c49072`  
Historical baseline acceptance HEAD: `d0cdb6c5b01f3bb1398f18eb70f68d5fd9f2f5c4`  
Historical baseline host SHA-256: `584b353cbf51e8da24d80b07ec0a5e2b6dfa48a70cbb203b34cef0bef91d4e97`  
Final status: **INTERNAL VALIDATION READY — not production ready**

This is the canonical phase index. Phase-specific documents below contain the
detailed design and limitations. No phase is marked complete unless the linked
evidence exists.

## Overall evidence

- OCX tests: **267 pass / 0 fail**, 1,771 assertions.
- `bun run acceptance`: **PASS** at clean `d0cdb6c5`; Android **SKIPPED**.
- `bun run check`: **PASS**, 27 patches owned, identity checks pass.
- `verify:release`: six artifacts verified; host build `7a12c49072`.
- External validation: **BLOCKED** (`reports/external-validation.json`).
- No installs/downloads were required for these phases. C: drive was not used
  for tool installation; if needed, use `D:`.

## Runtime isolation (post-Phase 14 integration fix)

This was the user-reported OCX/OpenCode collision fix.

- Dedicated engine roots: data/sessions, config, state, cache and temp under
  `ocx/`/`OCX_*` controls.
- Dedicated service registration: `service-ocx.json`.
- Dedicated derived service port; OpenCode keeps its own port.
- Compiled entrypoint sets `OCX_ISOLATED=1` and `OPENCODE_CLIENT=ocx` before
  loading global modules.
- Smoke: `ocx service start` on `OCX_HOME` temp produced
  `service-ocx.json`, port `31804`, and `.local/share/ocx/opencode.db`;
  `ocx service stop` stopped only OCX.
- Old shared sessions remain in the OpenCode data root; they are not migrated or
  deleted.

Evidence: `docs/OCX_ISOLATION.md`, patches 0025–0027, `paths.test.ts`,
`ocx-isolation.test.ts`.

## Phase matrix

| Phase | Result | Landed | Primary evidence | Remaining |
| --- | --- | --- | --- | --- |
| 0 | DONE | architecture, audit IDs, baseline benchmarks, patch ownership | `OCX_ENGINE_ARCHITECTURE.md`, `OCX_ENGINE_AUDIT.md`, `OCX_BASELINE_BENCHMARKS.md` | baseline host changed since first audit; historical values labeled |
| 1 | PARTIAL | dependency task graph, states, cycles, evidence, stable failures, retries, workflow completion gate, CLI plan/task | `OCX_TASK_GRAPH.md`, `task-graph.test.ts` | no automatic planner; task retries manual |
| 2 | PARTIAL | retry classification/jitter, attempt timeout, process-tree kill, duplicate tool suppression, idempotency journal, host recovery, ownership, destructive approval | `OCX_EXECUTION_HARDENING.md` | agent-internal tool effects not intercepted; no exhaustive crash injection |
| 3 | PARTIAL | final-boundary authorizer, model cannot grant, injection fixtures, canonical path/junction/UNC tests, SSRF/DNS/redirect policy, audit redaction, remote revocation | `docs/security/AUTHORIZATION.md`, `authorization.test.ts` | no OS sandbox/complete taint; DNS not socket-pinned; Windows TOCTOU residual |
| 4 | PARTIAL | extensible project map, rename correctness, 1k/10k/50k scale runs, mandatory context, memory expiry | `OCX_PROJECT_INTELLIGENCE.md`, `OCX_PERFORMANCE_EVIDENCE.md` | synthetic-only scale; no model-outcome retrieval eval |
| 5 | PARTIAL | VERIFIED/FAILED/NOT_VERIFIED/BLOCKED/SKIPPED/STALE, tree-bound evidence, stale rejection, review aid | `OCX_VERIFICATION_ENGINE.md`, `verification.test.ts` | no independent human review; no changed-test selection |
| 6 | PARTIAL | blocking placeholder/fake-success gate, `verify --gate`, TUI widths 40/80/120, line-end 13/14/16 | `OCX_UI_QUALITY.md`, `gate.test.ts` | no browser matrix (terminal product); no human visual/accessibility audit |
| 7 | PARTIAL | normalized provider errors, SSE dedupe/order/reconnect/Last-Event-ID, incomplete-stream failure, required model capabilities | `OCX_INTEROPERABILITY.md`, `http-agent.test.ts`, router tests | no real production vendor; no socket pinning/credit backpressure |
| 8 | PARTIAL | declared budgets, repeated 1k/10k/50k p50/p95, startup/incremental/query/RSS; budgets pass | `OCX_PERFORMANCE_EVIDENCE.md`, `scripts/index-scale.ts` | synthetic fixture; no optimization change; real-repo refs profiling open |
| 9 | PARTIAL | activation lock, concurrent rejection, stale lock, ENOSPC injection, SIGKILL at 10 phases, previous-generation restore | `OCX_CRASH_CONSISTENCY.md`, `activation*.test.ts` | no real disk-full volume/every fsync; permission fault injected |
| 10 | PARTIAL | build metafiles, per-artifact bundled graph, SBOM dependencies, explicit license unknowns | `OCX_SUPPLY_CHAIN.md`, `artifacts/bundled-graph.json`, `artifacts/sbom.cdx.json` | unknown license review; no independent supply-chain review |
| 11 | PARTIAL | six rebuilt artifacts, manifest/checksums/signing, source provenance; Android release rebuilt in Phase 15 | `reports/RELEASE_PROVENANCE_REPORT.md`, `reports/release-provenance.json` | Phase 15 hosted CI green; cross-target native tests green |
| 12 | PARTIAL | synthetic voice tests, completion/TUI responsive tests, accessible text mode | `docs/voice/*`, completion tests | human multilingual corpus and independent scoring blocked |
| 13 | BLOCKED | machine-readable validation probe; refuses release | `reports/external-validation.json`, `scripts/external-validation.ts` | credentials/hardware/humans/vendor absent |
| 14 | INTERNAL VALIDATION READY | adversarial reconciliation, exact acceptance, artifact identity, final decision | `OCX_FINAL_REVIEW.md`, `reports/FINAL_REPORT.md` | production promotion forbidden until external gates close |

Phase 15 is not defined in the roadmap. Further work requires explicit scope or
external inputs.

## Supply-chain snapshot

- Six artifact metafiles; per-artifact 316–317 bundled packages; 64 with
  source-import evidence.
- SBOM has artifact components plus six artifact dependency links.
- Four bundled unknown/review license items are explicitly listed in
  `OCX_SUPPLY_CHAIN.md`; none is silently approved.
- Runtime invocation is **unverified**; bundle presence is not reachability.

## Final claim boundaries

- Phase 14 had no hosted CI; Phase 15 run `46527195985` is green. Independent
  review, physical Android, human speech, public key ownership and real vendor
  validation remain blocked.
- Phase 15 rebuilt Android release APK/AAB; debug APK remains reused.
- No OS sandbox; capability checks only.
- No production-readiness claim.
