# OCX Documentation

Release: **OCX `1.0.0` / engine `2.4.3` / OCX Remote `1.0.0`** (2026-12-16)  
Current `main` engine sync: **OpenCode `v2.6.7` (`e78283a2…`)** (2026-12-23)
Android: `dev.ocx.remote` `1.0.0` (versionCode 4)  
Final status: **PRODUCTION RELEASE — documented supported scope**  
Validation: owner physical Android + cross-network cellular + real voice passed
(2026-12-16); independent internal security review pass completed with findings
fixed (`REMOTE_SECURITY_AUDIT.md`). See [RELEASE_READINESS.md](../RELEASE_READINESS.md)
and [remote/END_TO_END_GUIDE.md](remote/END_TO_END_GUIDE.md).

Historical evidence for the 1.0.0-rc.1 cycle remains in this directory and
`reports/`; engineering-excellence records below are retained as supporting
history unless marked current.

## Engineering excellence

- [Baseline and evidence](excellence/BASELINE.md)
- [Weakness register](excellence/WEAKNESS_REGISTER.md)
- [Agent architecture](excellence/AGENT_ARCHITECTURE.md)
- [Verification architecture](excellence/VERIFICATION_ARCHITECTURE.md)
- [Threat model](excellence/OCX_THREAT_MODEL.md)
- [Security validation](excellence/SECURITY_VALIDATION.md)
- [Final excellence report](../OCX_ENGINEERING_EXCELLENCE_REPORT.md)

## Start here

- [`../reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md) — consolidated Phase 0–15 report
- [`engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md) — canonical phase/evidence index
- [`engineering/OCX_FINAL_REVIEW.md`](engineering/OCX_FINAL_REVIEW.md) — final decision and claim boundaries
- [`engineering/OCX_EXTERNAL_BLOCKERS.md`](engineering/OCX_EXTERNAL_BLOCKERS.md) — blocked external gates
- [`OCX_ISOLATION.md`](OCX_ISOLATION.md) — OCX runtime separation

## Product and operation

- [`architecture.md`](architecture.md) — ownership and boundaries
- [`configuration.md`](configuration.md) — paths and isolated engine roots
- [`quickstart.md`](quickstart.md) — install/run
- [`cli-reference.md`](cli-reference.md) — commands
- [`troubleshooting.md`](troubleshooting.md) — recovery
- [`security.md`](security.md) and [`security/`](security/) — trust model
- [`remote/`](remote/) and [`voice/`](voice/) — optional interfaces
- [`remote/END_TO_END_GUIDE.md`](remote/END_TO_END_GUIDE.md) — OCX Remote end-to-end guide

## Engineering phases

> **Historical Baseline records.** Phase 0–14 documents are retained implementation/audit snapshots; patch counts and phase labels in them are not the current OCX 1.0.0 status. Current release evidence is in [`../RELEASE_READINESS.md`](../RELEASE_READINESS.md), [`engineering/OCX_FINAL_PRODUCTION_REPORT.md`](engineering/OCX_FINAL_PRODUCTION_REPORT.md), and [`engineering/OCX_PRODUCTION_CLOSURE_REGISTER.md`](engineering/OCX_PRODUCTION_CLOSURE_REGISTER.md). The authoritative patch map is [`upstream/local-patches.md`](upstream/local-patches.md).

| Phase | Document |
| --- | --- |
| 0 (Historical Baseline) | `engineering/OCX_ENGINE_ARCHITECTURE.md`, `OCX_ENGINE_AUDIT.md`, `OCX_BASELINE_BENCHMARKS.md` |
| 1 | `engineering/OCX_TASK_GRAPH.md` |
| 2 (Historical Baseline) | `engineering/OCX_EXECUTION_HARDENING.md` |
| 3 | `security/AUTHORIZATION.md` |
| 4 | `engineering/OCX_PROJECT_INTELLIGENCE.md` |
| 5 | `engineering/OCX_VERIFICATION_ENGINE.md` |
| 6 | `engineering/OCX_UI_QUALITY.md` |
| 7 | `engineering/OCX_INTEROPERABILITY.md` |
| 8 | `engineering/OCX_PERFORMANCE_EVIDENCE.md` |
| 9 | `engineering/OCX_CRASH_CONSISTENCY.md` |
| 10 | `engineering/OCX_SUPPLY_CHAIN.md` |
| 11 | `../reports/RELEASE_PROVENANCE_REPORT.md` |
| 12 | `voice/`, completion/TUI tests |
| 13 | `engineering/OCX_EXTERNAL_BLOCKERS.md` |
| 14 | `engineering/OCX_FINAL_REVIEW.md` |
| 15 | `engineering/OCX_FINAL_PRODUCTION_REPORT.md`, `OCX_PRODUCTION_CLOSURE_REGISTER.md` |

Historical pre-overlay phase reports (`OCX_PHASE1_REPORT.md` … `OCX_PHASE9_REPORT.md`) are labeled historical; they are not current release evidence.
