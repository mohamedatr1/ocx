# OCX Master Tracker

- Updated: 2026-11-28 (after P8 UX hardening)
- Baseline: `414e9610c8`, host SHA-256 `5b899fac773df3a354ba89addb48f66e2430424497b909530842446dacd09078`
- Source audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)
- Status vocabulary: **DONE**, **IN PROGRESS**, **BLOCKED**, **NOT STARTED**,
  **VERIFIED**, **NOT INDEPENDENTLY VERIFIED**.

The existing 64/69 tracker count is retained for continuity but is **not** a
production-readiness percentage. Phase 0 reopened P0/P1 defects that were
previously hidden by the count.

## Deliverables

| Deliverable | Status | Evidence |
| --- | --- | --- |
| Evolution audit | DONE | `docs/OCX_EVOLUTION_AUDIT.md` |
| Independent architecture assessment | DONE | `docs/architecture/OCX_INDEPENDENT_ARCHITECTURE.md` |
| Migration plan | DONE | `docs/architecture/OCX_MIGRATION_PLAN.md` |
| Performance baseline/results | DONE | `docs/performance/PERFORMANCE_BASELINE.md`, `PERFORMANCE_RESULTS.md` |
| Token intelligence assessment | DONE | `docs/intelligence/TOKEN_INTELLIGENCE.md` |
| Adaptive memory assessment | DONE | `docs/intelligence/ADAPTIVE_MEMORY.md` |
| Security hardening assessment | DONE | `docs/security/SECURITY_HARDENING.md` |
| TUI design system | DONE (target) | `docs/ux/TUI_DESIGN_SYSTEM.md` |
| Release readiness phase doc | DONE | `docs/release/RELEASE_READINESS.md` |
| Master tracker | DONE | this file |
| CHANGELOG entry | DONE | `CHANGELOG.md` |

## Work status

| Phase | Status | Notes |
| --- | --- | --- |
| 0 — Audit/evidence | DONE | Read-only audit; benchmarks recorded; no product code changed |
| Phase 1 evidence | DONE | `docs/OCX_PHASE1_REPORT.md`; P0/P1 boundary/safety fixes tested; native escape hatch improved |
| Phase 2 evidence | DONE (boundary slice) | `docs/OCX_PHASE2_REPORT.md`; ports/import gate/core-store/remote API adapter |
| Phase 3 evidence | IN PROGRESS | `docs/OCX_PHASE3_REPORT.md`; phase timings + 1k build/update |
| Phase 4 evidence | DONE (core scope) | `docs/OCX_PHASE4_REPORT.md`; tokenizer/ledger/cache/hierarchy/compression tests |
| Phase 5 evidence | DONE (core scope) | `docs/OCX_PHASE5_REPORT.md`; conflict/staleness/revalidation/learning tests |
| Phase 6 evidence | DONE (core scope) | `docs/OCX_PHASE6_REPORT.md`; durable state, ownership conflicts, bounded runner, explicit `workflow run --yes` |
| Phase 7 evidence | IN PROGRESS | `docs/OCX_PHASE7_REPORT.md`; profiles plus method-aware capability matrix; dependency license/reachability policy open |
| Phase 8 evidence | DONE | `docs/OCX_PHASE8_REPORT.md`; stable TUI branding only |
| Phase 9 evidence | IN PROGRESS (blocked) | `docs/OCX_PHASE9_REPORT.md`; Linux device + Android voice feedback; human corpus/physical device pending |
| Phase P8 evidence | DONE (local UX) | `engineering/audit/P8_PROGRESS.md`; `/ocx activity`, recovery hint, accessible text status |
| 1 — Boundary/security remediation | DONE | P0/P1 boundary/safety scope closed; Phase 3/7 items recorded |
| 2 — Independent core ports | DONE (boundary slice) | versioned ports, import gate, core project-store adapter and remote API adapter landed; CLI/TUI remain host adapters |
| 3 — Performance/resource | IN PROGRESS | real 8,803-file build 112–236 s; transaction/FTS dominant; index peak RSS 1,029,072 KiB after lifetime fix |
| 4 — Token intelligence | DONE (core scope) | provider profiles, ledger, LRU cache, production hierarchical selection and compression primitives; provider-exact tokenizer/model-quality dashboard deferred |
| 5 — Memory/project intelligence | DONE (core scope) | contradiction/staleness/revalidation records + review-only extraction; CLI diagnostics/semantic retrieval deferred |
| 6 — Execution/orchestration | DONE (core scope) | workflow state/CLI/TUI, ownership conflicts, bounded runner and explicit external-agent gate; worktree isolation remains open |
| 7 — Security hardening | IN PROGRESS | named profiles, capability matrix, remote/egress controls and compressed-text fail-closed landed; dependency license/reachability, sandbox and independent review open |
| 8 — TUI/branding | DONE | stable TUI branding/palette/key bindings; full TUI redesign removed from plan |
| 9 — Voice/remote validation | IN PROGRESS | Linux device/TTS/Android failure fixes; human corpus/physical validation blocked |
| 10 — Certification | NOT STARTED | Requires hosted CI/review |

## Verified baseline capabilities

| Capability | Verified evidence |
| --- | --- |
| Host build/version identity | `bun run check`, `ocx version --json`, build `414e9610c8` (local rebuild includes post-RC fix; public pre-release predates it) |
| Acceptance evidence | v2 artifact records HEAD/branch/dirty/upstream/version and command/timestamps |
| OCX service package isolation | no upstream imports in `overlay/packages/ocx/src` |
| Prompt completion core | predictor/ghost/keymap tests; TUI completion/activity tests |
| Index/memory/security/router/workflow unit suites | `bun run acceptance`; focused package tests |
| License policy | `bun run license:audit --strict`: 18 allowed |
| OCX splash logo | patch 0016, TUI 444 tests, host build smoke |
| Context/cost baseline | synthetic context bench and 10-task retrieval baseline |

## Reopened / broken

| Item | Severity | Evidence |
| --- | --- | --- |
| Remote command → host shell interpolation | P0 High / mitigated | explicit non-default `commands` scope; per-command approval remains open |
| Production context symbol query | P0 | `ocx-context.ts` selects absent `line` from `symbol_fts` |
| Watch misses tracked deletions | P0 | `changedFiles` uses `ACMR`; stale index entries |
| Benchmark index pollution | P1 | `scripts/bench.ts` no temp `OCX_HOME`; cleanup no-op |
| Large-repo build/RSS | P1 | 339 s / 1.2 GiB loaded-host baseline |
| Native-mode leaks | P1 | unconditional core plugin, `/pair` rename, logo |
| Documentation claims | P1 | “no listener”, native unchanged, stale patch file lists |
| Android voice/accessibility | P1/P7 | system recognizer, no semantics/dynamic type |
| Human voice corpus/hosted CI/physical device/review | BLOCKED | external resources |

## External gates

| Gate | Status | Blocking reason |
| --- | --- | --- |
| Hosted CI retained run | BLOCKED | no runner/credentials |
| Human-verified multilingual voice | BLOCKED | no recordings/reviewer |
| Physical Android/cellular | BLOCKED | no device/SIM/accelerated emulator |
| Accessibility/Android UX review | BLOCKED | no reviewer |
| Independent security/speech review + public trust | BLOCKED | no external reviewer/key owner |

## Next action

Do **not** start Phase 2-10 feature work. Execute Phase 1 in this order:

1. remote command authorization fix + tests;
2. production context query/root/cache fix + tests;
3. watch deletion + benchmark isolation fixes;
4. native guards and documentation truth;
5. total-byte/RSS resource guard.

Every item must link to a test/artifact before status becomes DONE.
