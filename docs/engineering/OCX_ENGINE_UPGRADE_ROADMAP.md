# OCX Engine Upgrade Roadmap

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Current candidate: `1.0.0-rc.1`  
Artifact build: `251b3d9a40`  
Exact acceptance HEAD: `251b3d9a402b28a8de57f149b0977e085b65dfad`  
Upstream: `4e517ca4987fd57daffef1b47dd16c31c165b114` (`2.4.3`)  
Host SHA-256: `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68`  
Final status: **INTERNAL VALIDATION READY — not production ready**  
Canonical phase index: `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`

This plan covers the full engine upgrade request plus the remaining local and external gaps. It is ordered by dependency, not by perceived feature value. A phase is not complete because a document or mock exists; its exit evidence must exist.

## Status vocabulary

- **COMPLETE** — implemented and independently verified.
- **PARTIAL** — implemented but missing a required failure mode, test, or artifact.
- **ENGINEERING GAP** — implementable locally, not yet done.
- **EXTERNALLY BLOCKED** — requires CI credentials, hardware, human recordings, or independent reviewers.
- **DEFERRED** — not required for 1.0.0, explicitly out of scope.
- **FAILED** — attempted and rejected/non-working.

## Current verified baseline

- **270 OCX tests pass / 0 fail**, 1,792 assertions; Android suite skipped (no Gradle).
- Six host targets rebuilt, signed and identity-verified.
- Historical Phase 0 real fixture: **63.6 s**, transaction/refs **35.3 s** on 8,809 files / 180,238 symbols; current synthetic 50k budget evidence is in `OCX_PERFORMANCE_EVIDENCE.md`.
- Crash-safe temporary DB activation with previous-generation recovery.
- Real Windows process kill during rebuild left the active index healthy.
- SIGKILL at 10 activation phases tested; activation lock/concurrency covered.
- Watch invalidation fixed for same-tick/same-size edits.
- Dependency license/reachability policy implemented conservatively.
- HTTP/SSE adapter conformance-tested; no external production vendor.
- No OS sandbox; capability checks only.
- Android release APK/AAB were rebuilt; the debug APK remains reused.
- Hosted CI is green (run `46527195985`); human voice, physical Android and independent review remain unavailable.

Phase 15 is **Production Readiness Closure**: `docs/engineering/OCX_PHASE_15_PLAN.md`. Its final verdict is NOT PRODUCTION READY; high-severity blockers remain.

## Priority phases

| Phase | Name | Priority | Current state | Depends on |
| --- | --- | --- | --- | --- |
| 0 | Baseline, architecture map, reproducible audit | P0 | DONE (Phase 0) | — |
| 1 | Engineering task graph and completion evidence | P0 | PARTIAL (graph/completion gate; no auto-planner) | 0 |
| 2 | Execution lifecycle hardening | P0 | PARTIAL (retry/process/recovery/approval; agent-internal effects open) | 1 |
| 3 | Trust boundaries and authorization | P0 | PARTIAL (final-boundary executor, path/network/injection tests; no OS sandbox/taint) | 0 |
| 4 | Project intelligence: discovery/index/memory/context | P1 | PARTIAL (map, rename, scale runs, mandatory context, expiry; no p50/p95 or model eval) | 0 |
| 5 | Verification and independent review engine | P0 | PARTIAL (states/stale/evidence; no independent human review or changed-test selection) | 1,2 |
| 6 | General engineering + UI engineering standards | P1 | PARTIAL (gate/TUI widths; browser viewports N/A) | 4,5 |
| 7 | Model/provider/agent interoperability | P1 | PARTIAL (protocol lifecycle/model requirements; no real vendor) | 2,5 |
| 8 | Performance: transaction/refs/memory/startup | P0 | PARTIAL (budgets pass on synthetic fixtures; no optimization change) | 0,2 |
| 9 | Crash consistency and fault-injection proof | P0 | PARTIAL (lock/concurrency/SIGKILL; no real disk-full) | 1,2 |
| 10 | Dependency/supply-chain/bundled artifact proof | P0 | PARTIAL (per-artifact graph/SBOM; unknown licenses) | 0 |
| 11 | Release provenance, CI-ready build, Android rebuild | P0 | PARTIAL (local six-target signed; hosted CI/build PASS; Android release rebuilt) | 10 |
| 12 | Voice/completion/TUI product engineering | P2 | PARTIAL (synthetic/TUI evidence; human corpus blocked) | 0 |
| 13 | External validation | P0 | BLOCKED (physical Android, human corpus/review, signing owner, vendor) | 11 |
| 14 | Final adversarial review and release decision | P0 | INTERNAL VALIDATION READY (not production) | all |
| 15 | Production readiness closure | P0 | NOT PRODUCTION READY (closure register; OS sandbox/external gates open) | all |

## Phase 0 — Baseline and architecture map

**Goal:** one reproducible source of truth.

Tasks:

- Produce `OCX_ENGINE_ARCHITECTURE.md` with entry points, state ownership, trust boundaries, lifecycle and persistence.
- Produce `OCX_ENGINE_AUDIT.md` using finding IDs, severity, file/function, repro, impact, fix, test.
- Produce `OCX_BASELINE_BENCHMARKS.md` with exact host, cache, source and commands.
- Inventory all upstream patches and OCX/upstream boundaries.
- Verify current claims rather than copying reports.
- Record current failures and flaky tests.

Exit evidence:

- exact commit and clean tree
- reproducible test/benchmark commands
- architecture diagram and subsystem table
- prioritized finding backlog with owners

## Phase 1 — Engineering task graph and completion evidence

**Goal:** make planning and “done” real.

Tasks:

- Add a dependency-aware task graph with states: planned, in-progress, blocked, failed, verified, complete.
- Each node: objective, scope, files, dependencies, acceptance criteria, tests, risk.
- Incremental replanning; completed nodes never silently repeat.
- Failed nodes retain error context and retry count.
- Completion requires evidence objects: command, exit code, tree identity, timestamp, scope.
- Model assertions are never completion evidence.
- Add stale-evidence invalidation on source/config/dependency change.
- CLI/TUI display graph state and blockers.

Exit evidence:

- tests for dependency ordering, cycles, failure retention, stale evidence, duplicate prevention
- an interrupted task resumes without redoing completed nodes
- a failed task cannot transition to complete

## Phase 2 — Execution lifecycle hardening

Tasks:

- bounded retries with backoff+jitter for transient errors only
- permanent-error classification
- duplicate tool-call suppression
- cancellation propagation to child process trees
- process cleanup, output caps, timeouts
- idempotency keys for external effects
- session recovery after host shutdown
- concurrent task file ownership enforcement across every entry point
- explicit approval boundary for destructive actions

Exit evidence:

- fault tests for crash/restart/cancel/timeout
- no duplicate destructive action under retry/resume
- process-tree cleanup on Windows and POSIX

## Phase 3 — Trust boundaries and authorization

Tasks:

- centralized authorized executor for read/write/delete/exec/network/host/secret/remote
- model instructions cannot grant permission
- final-boundary checks independent of UI/CLI validation
- prompt-injection fixtures for repo/tool/remote content
- canonical path + reparse/junction/UNC/hardlink/TOCTOU tests
- SSRF, DNS rebinding, redirect destination validation
- secret redaction before logs/context/egress
- remote replay/revocation/session isolation/capability escalation tests
- supply-chain signature/provenance tests
- threat model with residual risks

Exit evidence:

- negative tests for every privileged route/tool
- audit records without secrets
- explicit statement of what is and is not an OS sandbox

## Phase 4 — Project intelligence

Tasks:

- extensible language/framework/build detectors
- project map: entry points, boundaries, tests, configs, API/schema/deploy
- incremental index correctness for add/delete/rename/import/symbol/ref changes
- 1k/10k/50k-file fixtures with p50/p95 latency and peak RSS
- large-file and binary handling
- stale-symbol/reference prevention
- project memory provenance, expiry, obsolete-fact handling
- context budgeting that preserves requirements, security constraints, unresolved defects, tests and decisions
- measured retrieval sufficiency and token efficiency

Exit evidence:

- index quality fixtures at each scale
- no silent truncation/partial results
- memory cannot override current repository evidence
- context evaluation with model-outcome tests where available

## Phase 5 — Verification and independent review

Tasks:

- project-aware check selection
- changed/impact-aware test selection with integration safeguards
- explicit VERIFIED/FAILED/NOT VERIFIED/BLOCKED/SKIPPED/STALE states
- recorded command, exit code, commit, diff, environment, timestamp, evidence ref
- partial failure cannot become success
- independent diff review for correctness, security, error paths, concurrency, UX, accessibility
- regression test required for every fixed defect

Exit evidence:

- stale-evidence fixture fails
- failed/skipped/blocked remain distinct in CLI/JSON/TUI
- review findings fixed or explicitly deferred

## Phase 6 — General engineering and UI standards

Tasks:

- project-stack preservation and architecture reasoning
- implementation quality gate: boundaries, edge cases, validation, logging, tests, docs
- no placeholder APIs/fake data/fake success
- UI process: audience, workflow, hierarchy, tokens, responsive behavior, accessibility
- real browser verification at 1440×900, 1280×800, 768×1024, 390×844
- interaction tests for forms/search/filters/dialogs/loading/empty/error states
- critical interaction regression tests

Exit evidence:

- benchmark project passes functional and visual review
- no dead controls or fake backend states
- screenshots and interaction evidence retained

## Phase 7 — Model and agent interoperability

Tasks:

- capability-aware model compatibility tests: empty/204/malformed/partial/rate-limit/context-overflow
- no silent model downgrade
- normalized provider errors and timeout behavior
- stable adapter contract: identity, lifecycle, context, tools, approvals, cancellation, results, cleanup
- HTTP/SSE lifecycle: reconnect, replay, duplicate/out-of-order events, backpressure, partial messages
- one real external production agent integration if a supported endpoint/credential exists
- otherwise complete harness and mark blocked

Exit evidence:

- conformance tests for protocol lifecycle
- one real external end-to-end task or explicit external blocker
- no claim of agent independence from mocks

## Phase 8 — Performance

Targets:

- establish pre-declared budgets for 1k/10k/50k files
- profile transaction/refs, FTS, parse, search, startup, memory
- optimize based on measured evidence only
- preserve symbol/ref counts and query correctness

Exit evidence:

- repeated cold/warm runs, median/p95
- peak and retained RSS
- incremental update and query latency
- before/after on same fixture/cache/load

No speed claim from incomparable runs.

## Phase 9 — Crash consistency

Tasks:

- formal activation protocol review on Windows/Linux/macOS
- disk-full injection on a disposable volume
- kill at each rename/fsync/cleanup step
- concurrent activation attempts
- corrupt/missing temp, permission failure, lock contention
- recoverability invariants and orphan cleanup

Exit evidence:

- last-good index remains usable or previous is restored
- no incomplete temp activates
- recovery is deterministic and observable
- OS-level test evidence, not only file-state mocks

## Phase 10 — Dependency and supply-chain proof

Tasks:

- artifact-specific build metafiles/SBOMs
- map declared → resolved → imported → bundled → runtime
- confidence/evidence per relationship
- license policy with exceptions and unknown handling
- lockfile integrity and vulnerability triage
- no “installed = reachable” or “vulnerable = exploitable” claims

Exit evidence:

- per-target bundled graph and SBOM
- license report with explicit unknown/review/deny
- reproducible generation command

## Phase 11 — Release provenance and Android

Tasks:

- clean source commit for every artifact
- six-target build from that source
- machine-readable manifest
- Android release APK/AAB rebuilt; debug APK explicitly reused
- signing identity and key ownership
- rollback/downgrade/interrupted-update behavior
- hosted CI procedure; hosted runs `46527195985` and `46520462724` retained

Exit evidence:

- artifact → source → build command → hash → signature
- no reused debug APK presented as rebuilt; release APK/AAB rebuilt
- Android provenance explicit

## Phase 12 — Voice, completion and TUI

Tasks:

- natural English/French/Algerian Arabic/code-switch corpus
- WER/CER, identifier accuracy, deletion/hallucination/false-rejection rates
- synthetic samples clearly separated
- local completion latency and irrelevant-suggestion measurement
- TUI resize/Unicode/Arabic/keyboard/error/cancellation tests
- accessible mode and keyboard-only paths

Exit evidence:

- human corpus and independent scoring, or explicit blocked status
- terminal matrix evidence
- no production multilingual claim from synthetic data

## Phase 13 — External validation

Required inputs:

- physical Android device + cellular SIM
- human voice recordings/consent/reviewers
- independent security/accessibility reviewer
- public key owner and revocation/rotation process
- real external agent endpoint/credentials

Until provided, mark **EXTERNALLY BLOCKED** and do not promote release.

## Phase 14 — Final review and release decision

Tasks:

- adversarial diff review
- full acceptance on exact clean source
- release identity verification
- confirm every claim maps to evidence
- reconcile tracker and final report
- document residual risks and blockers

Status choices:

- NOT READY
- INTERNAL VALIDATION READY
- RELEASE CANDIDATE
- PRODUCTION RELEASE READY

## Execution order

```mermaid
flowchart LR
  P0[Baseline] --> P1[Task graph]
  P0 --> P3[Security]
  P1 --> P2[Execution]
  P2 --> P5[Verification]
  P0 --> P4[Project intelligence]
  P4 --> P6[Engineering/UI]
  P5 --> P6
  P2 --> P7[Agents]
  P5 --> P7
  P0 --> P8[Performance]
  P2 --> P9[Crash]
  P0 --> P10[Supply chain]
  P9 --> P11[Release]
  P10 --> P11
  P7 --> P11
  P11 --> P13[External validation]
  P12[Voice/TUI] --> P13
  P13 --> P14[Final review]
```

## Recommended immediate sequence

1. Phase 0 architecture/audit docs and baseline commands.
2. Phase 1 task graph + evidence-based completion.
3. Phase 9 disk-full/kill-at-step harness (uses the new activation design).
4. Phase 3 centralized authorization + prompt-injection tests.
5. Phase 8 transaction/refs profiling and bounded optimization.
6. Phase 10 bundled dependency graph.
7. Phases 11/13 external gates and release.

Do not start Phase 6 UI or Phase 7 external agent integration before Phases 1–5 have evidence; otherwise the engine will produce attractive claims without reliable execution.
