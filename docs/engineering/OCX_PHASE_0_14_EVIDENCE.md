# OCX Phase 0–14 Implementation Evidence

Date: 2026-11-30  
Release candidate: `1.0.0-rc.1` (OpenCode `2.4.1` pinned)  
Artifact build: `a08e1b0a38`  
Exact acceptance HEAD: `27bff7986727bcae21f1a60025d1954b53300f27`  
Host SHA-256: `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`  
Final status: **INTERNAL VALIDATION READY — not production ready**

This is the canonical phase index. Phase-specific documents below contain the
detailed design and limitations. No phase is marked complete unless the linked
evidence exists.

## Overall evidence

- OCX tests: **263 pass / 0 fail**, 1,766 assertions.
- `bun run acceptance`: **PASS** at clean `27bff798`; Android **SKIPPED**.
- `bun run check`: **PASS**, 27 patches owned, identity checks pass.
- `verify:release`: six artifacts verified; host build `a08e1b0a38`.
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
| 11 | PARTIAL | six rebuilt artifacts, manifest/checksums/signing, source provenance, Android reuse explicit | `reports/RELEASE_PROVENANCE_REPORT.md`, `reports/release-provenance.json` | no hosted CI; Android reused; cross-targets not natively executed |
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

- No hosted CI, independent review, physical Android, human speech, public key
  ownership, or real vendor validation claim.
- Android artifacts are reused, not rebuilt.
- No OS sandbox; capability checks only.
- No production-readiness claim.
