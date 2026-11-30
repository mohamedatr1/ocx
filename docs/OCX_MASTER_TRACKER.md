# OCX Master Tracker

- Updated: 2026-11-30
- Artifact build: `7a12c49072`
- Exact acceptance: `d0cdb6c5b01f3bb1398f18eb70f68d5fd9f2f5c4`
- Host SHA-256: `584b353cbf51e8da24d80b07ec0a5e2b6dfa48a70cbb203b34cef0bef91d4e97`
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
| 11 Provenance | PARTIAL | local six-target; Android reused; no hosted CI |
| 12 Voice/TUI | PARTIAL | synthetic/TUI; human corpus blocked |
| 13 External validation | BLOCKED | input gate refuses promotion |
| 14 Final review | INTERNAL VALIDATION READY | exact acceptance/reconciliation |

## Runtime isolation

OCX and OpenCode have separate engine data/config/state/cache, sessions, service
registration and ports. OCX service file is `service-ocx.json`; OpenCode keeps
`service.json`. See `docs/OCX_ISOLATION.md`.

## Verification snapshot

- 267 OCX tests pass / 0 fail, 1,771 assertions.
- Acceptance PASS at clean `d0cdb6c5`; Android SKIPPED.
- `bun run check` PASS; 27 patches.
- Six artifacts verified; host SHA `584b353c…`.
- External validation **BLOCKED**.

## External gates

Hosted CI, physical Android/cellular, human multilingual corpus and independent
scoring, independent security/accessibility/license review, public key
ownership/revocation, and a real external agent endpoint.
