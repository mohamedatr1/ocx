# OCX Master Tracker

- Updated: 2026-11-30
- Artifact build: `a08e1b0a38`
- Exact acceptance: `27bff7986727bcae21f1a60025d1954b53300f27`
- Host SHA-256: `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`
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

- 263 OCX tests pass / 0 fail, 1,766 assertions.
- Acceptance PASS at clean `27bff798`; Android SKIPPED.
- `bun run check` PASS; 27 patches.
- Six artifacts verified; host SHA `c646426f…`.
- External validation **BLOCKED**.

## External gates

Hosted CI, physical Android/cellular, human multilingual corpus and independent
scoring, independent security/accessibility/license review, public key
ownership/revocation, and a real external agent endpoint.
