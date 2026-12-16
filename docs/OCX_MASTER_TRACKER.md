# OCX Master Tracker

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).


- Updated: 2026-11-30
- Artifact build: `251b3d9a40`
- Exact acceptance: `251b3d9a402b28a8de57f149b0977e085b65dfad`
- Host SHA-256: `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68`
- Final status: **INTERNAL VALIDATION READY — not production ready**

This tracker supersedes the historical 64/69 count. The authoritative phase
evidence is `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`; the final report is
`reports/FINAL_REPORT.md`.

## Phase status

| Phase | Status | Evidence / remaining |
| --- | --- | --- |
| 0 Baseline/audit | DONE | `OCX_ENGINE_ARCHITECTURE.md`, `OCX_ENGINE_AUDIT.md`, `OCX_BASELINE_BENCHMARKS.md` |
| 1 Task graph | PARTIAL | task states/evidence/completion gate; no auto-planner |
| 2 Execution lifecycle | PARTIAL | retries/process/recovery/approval; agent-internal effects open |
| 3 Trust boundaries | PARTIAL | authorizer/path/network/injection; no OS sandbox/taint |
| 4 Project intelligence | PARTIAL | map/scale/context/expiry; no p50/p95/model eval |
| 5 Verification | PARTIAL | six states/stale evidence; no independent human review |
| 6 UI/quality | PARTIAL | gate/TUI widths; browser matrix N/A |
| 7 Interoperability | PARTIAL | SSE lifecycle/capabilities; no real vendor |
| 8 Performance | PARTIAL | synthetic budgets pass; no optimization |
| 9 Crash consistency | PARTIAL | lock/SIGKILL/ENOSPC injection; no real disk-full |
| 10 Supply chain | PARTIAL | bundled graph/SBOM; unknown licenses |
| 11 Provenance | PARTIAL | local six-target signed project-locally; hosted CI and hosted six-target build PASS; Android release rebuilt |
| 12 Voice/TUI | PARTIAL | synthetic/TUI; human corpus blocked |
| 13 External validation | BLOCKED | input gate refuses promotion |
| 14 Final review | INTERNAL VALIDATION READY | exact acceptance/reconciliation |
| 15 Production closure | NOT PRODUCTION READY | hosted CI/build PASS; OS sandbox and external gates open |

## Runtime isolation

OCX and OpenCode have separate engine data/config/state/cache, sessions, service
registration and ports. OCX service file is `service-ocx.json`; OpenCode keeps
`service.json`. See `docs/OCX_ISOLATION.md`.

## Verification snapshot

- 278 OCX tests pass / 0 fail, 1,839 assertions.
- Acceptance PASS at clean `251b3d9a40`; Android skipped locally; Android companion PASS in hosted CI.
- `bun run check` PASS; 27 patches.
- Six artifacts verified; host SHA `c94de7d4…`.
- Hosted CI run `46527195985` PASS (9/9); hosted release six-target build/verify PASS (`46520462724`).
- External validation **BLOCKED** on hardware, humans, independence, signing ownership and vendor.

## External gates

Physical Android/cellular, human multilingual corpus and independent scoring,
independent security/accessibility/license review, public key
ownership/revocation, and a real external agent endpoint.
