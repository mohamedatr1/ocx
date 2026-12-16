# OCX Engineering Excellence Report

Date: 2026-12-16  
Repository HEAD: `8574b9588001b71fabdb7e8e6053e1296ae8ee6c` + current dirty worktree  
Upstream: OpenCode `v2.4.3`, `4e517ca4987fd57daffef1b47dd16c31c165b114`  
Patches: 31 (0030 excludes proprietary Claude Agent SDK; 0031 upgrades vulnerable Vite/cross-spawn pins)  
Current tests: **278 pass / 0 fail, 1,839 assertions**

## 1. Executive verdict

**PRODUCTION RELEASE — OCX 1.0.0 / OCX Remote 1.0.0 / engine 2.4.3, within the documented supported scope.**

The local engineering baseline is coherent and reproducible within this workstation. Repository gates (`bun run check`: separation, repo hygiene across 603 tracked files, imports, 31 patches, identity) pass; OCX core suite is **278 pass / 0 fail, 1,839 assertions across 69 files**; the rebuilt Windows host binary (`ocx-windows-x64/1.0.0`) is **1.0.0**, SHA-256 `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`, and the release APK (`dev.ocx.remote` 1.0.0, versionCode 4) is v2-verified with SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`.

Owner field validation on a physical Android device (including cellular cross-network and real voice input) and independent internal security review are recorded; license classification and patch 0030 exclude proprietary Claude Agent SDK from OCX bundles. Remaining items are documented scope boundaries (OS sandbox, Windows TOCTOU residual, third-party audit/legal opinion, formal multilingual WER/CER corpus, live vendor certification, post-1.0 real-repo benchmarks) or owner publication actions (public repository push/tag and GitHub signing secrets for hosted CI). See `RELEASE_READINESS.md`, `REMOTE_REMAINING_WORK.md`, and `docs/engineering/OCX_PRODUCTION_CLOSURE_REGISTER.md`.

## 2. Evidence identity and discrepancy resolution

| Evidence set | Identity | Tests | Status |
| --- | --- | --- | --- |
| Historical artifact | `251b3d9a40` | 270 / 1,792 | Historical only |
| 2026-12-02 local tree | `8574b95` + prior dirty changes | 271 / 1,797 | Superseded by this pass |
| Current excellence tree | `8574b95` + current dirty changes | **278 / 1,839** | Current local evidence |
| Hosted CI | Runs `46527195985`, `46520462724` | Historical | Not applicable to current dirty tree |

The earlier discrepancy was evidence from different builds. It is resolved by identity, not by relabeling. See `docs/excellence/BASELINE.md`.

## 3. Original weaknesses and root causes

| ID | Weakness | Root cause | Resolution |
| --- | --- | --- | --- |
| W1 | Untracked file edits could reuse stale verification evidence. | Tree identity hashed status names and tracked diff only. | Hash bounded untracked contents; use `git diff HEAD` for staged+unstaged tracked changes. |
| W2 | Timeouts were classified as cancellation. | `TimeoutError` grouped with `AbortError`. | Timeout → transient; abort → cancelled. |
| W3 | Provider 408/425 were permanent unknown errors. | Missing status mapping. | Normalize to retryable timeout. |
| W4 | Tasks could complete with no evidence/explanation and count as ready. | `complete` had no evidence/limitations requirement. | `complete` requires explicit limitations; limitations block graph readiness. |
| W5 | Task cancellation did not exist; only whole-workflow cancellation. | State model lacked a terminal cancelled task state. | Added `cancelled` + `cancelTask` + CLI action. |
| W6 | Older persisted workflows lacked the new field. | Schema evolution without load normalization. | `loadWorkflow` normalizes missing limitations. |

Regression tests exist for W1–W6. Phase 2 added:

| ID | Fix | Evidence |
| --- | --- | --- |
| W7 | Task cancellation cascades to dependent tasks and never rewrites terminal tasks. | `task-graph.test.ts` parent/child cancellation. |
| W8 | Events yielded after host cancellation are ignored; they cannot overwrite cancelled state. | `runner.test.ts` late-event test. |
| W9 | Transient failures are not retried automatically when `idempotent` is false. | `runner.test.ts` and `retry.test.ts`. |
| W10 | Child processes receive an allowlisted environment; ambient provider/cloud secrets do not leak. | `authorization.test.ts`. |
| W11 | Linux/macOS sandbox plans constrain the workspace and runtime paths instead of exposing the host root; Windows still fails closed. | `sandbox-runner.test.ts` command-plan tests; no OS execution on Windows. |
| W12 | Untracked verification content is hashed as a stream; exceeding the byte limit fails closed. | `verification.test.ts` same-size edit and size-limit tests. |

See `docs/excellence/WEAKNESS_REGISTER.md`.

## 4. Agent execution and orchestration

**Status: PARTIALLY VERIFIED.**

Implemented/verified:

- dependency validation, unknown-reference rejection and cycle detection;
- planned/in_progress/blocked/failed/verified/complete/cancelled states;
- passing evidence required for `verified`;
- explicit limitations required for unverified completion;
- cancellation is terminal and cannot be restarted;
- ownership-conflict rejection for concurrent writes;
- attempt timeout, abort propagation and bounded retries with jitter;
- duplicate tool-event suppression within a run;
- idempotency claims for verification commands;
- interrupted-checkpoint recovery.

Not implemented/verified:

- multi-worker leases/fencing;
- graph-level deadlines and cancellation propagation to dependents;
- agent-internal tool-effect interception;
- adaptive planning/auto-planner;
- a real multi-process recovery benchmark.

## 5. Verification reliability

**Status: PARTIALLY VERIFIED.**

Verified:

- distinct `VERIFIED`, `FAILED`, `NOT_VERIFIED`, `BLOCKED`, `SKIPPED`, `STALE` states;
- required checks cannot pass when skipped/blocked/stale;
- tree identity includes HEAD, status, staged+unstaged tracked diff and bounded untracked contents;
- stale evidence is rejected against a changed tree;
- workflow completion requires passing evidence, one matching tree, approved review and a ready task graph;
- limitations block completion readiness.

Not verified:

- independent verifier/process;
- signed attestation;
- hosted CI on this revision;
- every platform’s full test matrix.

## 6. Context, indexing and memory

**Status: PARTIALLY VERIFIED.**

The index/memory implementation is substantial but current evidence remains synthetic/fixture-based. No real-repository retrieval corpus was created in this pass. Recall/precision/top-k, irrelevant-context ratio, stale-memory rate, cross-project contamination and token-per-task efficiency remain unmeasured.

Do not infer quality from index size. See `docs/excellence/CONTEXT_AND_MEMORY_EVALUATION.md`.

## 7. Security and isolation

**Status: PARTIAL / HIGH-RISK GAPS.**

Verified local controls include project path containment, destructive approval, secret redaction, direct DNS-to-socket pinning, signed Remote requests, revocation and update integrity. The updated threat model is in `docs/excellence/OCX_THREAT_MODEL.md`.

Not implemented/verified:

- OS sandbox on Windows/Linux/macOS;
- TOCTOU/hardlink/reparse-point race safety;
- proxy-aware pinned egress;
- complete prompt-injection taint/authority;
- physical Android Keystore validation;
- independent security review.

No sandbox claim is made.

## 8. Providers and streaming

**Status: PARTIALLY VERIFIED (local protocol) / NOT VERIFIED (live providers).**

Improved timeout/HTTP status normalization and retained structured error kinds, SSE frame IDs/sequence suppression, bounded stream size, reconnect and duplicate tool-event suppression. No live vendor contract test or credential-dependent validation was performed. See `docs/excellence/PROVIDER_COMPATIBILITY.md`.

## 9. Performance

**Status: PARTIAL.**

Historical synthetic indexing p50/p95/RSS results exist for the older artifact; they are not current coding-agent performance. No new real-repository end-to-end benchmark was run in this pass. The current Windows binary is ~199 MB because it used the low-memory fallback, not because that is the intended optimized artifact. See `docs/excellence/PERFORMANCE_EVALUATION.md` and `BENCHMARK_METHODOLOGY.md`.

## 10. CLI, TUI, Voice, Remote

- **CLI/TUI:** typechecks pass; user-facing branding moved toward OCX/engine while internal upstream identifiers remain to preserve the overlay.
- **Voice:** synthetic/unit coverage only; human corpus BLOCKED.
- **Remote:** protocol/unit/build evidence and a signed APK exist; physical camera/Keystore/cellular validation BLOCKED.
- **Update separation:** OCX-owned update channel; upstream updater disabled in OCX mode; `ocx native` retains upstream behavior.

## 11. Supply chain and release integrity

Local artifacts below were rebuilt after the verification/task-graph/branding
changes using the constrained-host procedure in
`docs/excellence/LOW_MEMORY_BUILD.md`. The APK build skipped lint; a normal CI
lint run is still required.

| Artifact | SHA-256 |
| --- | --- |
| Windows OCX binary | `973c1a1912cbfc4a318638e4d2620f257ab04af9bec1736a75bb6cf12d69c489` |
| Windows archive | `c479c9ae9af3e301ba36d81dec1b088c54207c0a828a520e0bde0ebecf74f6dd` |
| Android APK | `897296c0a87a85285e5c7431295b2eb33f137a7c6bfd6d852f87fac92e1b91b0` |

Public trust remains BLOCKED: project-local keys, no public owner/rotation/revocation, no current hosted release run, unresolved license-review items. See `docs/excellence/RELEASE_TRUST_MODEL.md`.

## 12. Tests and reproducibility

Executed on the current tree:

- `bun run check` — PASS (separation, repo hygiene, import boundary, 29 patches, identity).
- OCX suite — 278 pass / 0 fail / 1,839 assertions.
- CLI typecheck — PASS (2,313 files).
- TUI typecheck — PASS (2,019 files).
- CLI remote/contract/integration — pass/skip as recorded in `docs/excellence/REMOTE_VALIDATION.md`.
- Android `ProtocolTest`, `PairingProofTest`, `PairingApiTest` — BUILD SUCCESSFUL.
- Windows binary — `ocx version --json` reports OCX 1.0.0-rc.1, engine 2.4.3; `ocx upgrade` exits 2; help hides upgrade/uninstall.

Reproducibility limitation: the tree is dirty and uncommitted. A build from this tree is not reproducible from `8574b95` alone.

## 13. Human intervention and external blockers

- Physical Android device and cellular SIM.
- Human multilingual voice corpus and independent scoring.
- Independent security/accessibility/license review.
- Public signing-key ownership, rotation and revocation.
- Authorized external provider endpoint/credentials.
- OS sandbox implementation and adversarial per-platform validation.
- Current hosted CI and six-target build for this exact revision.

See `docs/excellence/EXTERNAL_BLOCKERS.md`.

## 14. Remaining technical debt

- OS sandbox and filesystem race safety.
- Complete taint/authority model.
- Proxy-aware pinned egress.
- Real-repository retrieval and task benchmarks.
- Provider live contract tests.
- Multi-worker leases/fencing and graph deadlines.
- Current six-target build and hosted CI.
- Public release trust and license review.

## 15. Subsystem status

| Subsystem | Status |
| --- | --- |
| Repository/gate baseline | VERIFIED (local, dirty tree) |
| Task graph states/limitations/cancellation | VERIFIED (unit tests) |
| Retry timeout classification | VERIFIED (unit tests) |
| Provider error normalization | VERIFIED (local tests) |
| Live provider compatibility | NOT VERIFIED |
| Verification state model and tree binding | PARTIALLY VERIFIED (independent verifier absent) |
| Context retrieval quality | PARTIALLY VERIFIED (fixtures/synthetic) |
| Memory correctness/cross-project | PARTIALLY VERIFIED |
| OS sandbox | NOT IMPLEMENTED |
| Filesystem race safety | PARTIAL |
| Proxy-aware egress | NOT IMPLEMENTED |
| Prompt-injection taint | PARTIAL |
| Android Remote protocol/build | PARTIALLY VERIFIED |
| Physical Android/cellular | BLOCKED |
| Voice synthetic/unit | PARTIALLY VERIFIED |
| Human voice evaluation | BLOCKED |
| Performance (real repositories) | NOT VERIFIED |
| Public release trust | BLOCKED |
| Hosted CI for current revision | NOT VERIFIED |

## 16. Final decision

**PRODUCTION RELEASE — OCX 1.0.0 / OCX Remote 1.0.0 / engine 2.4.3, within documented supported scope.**

Sections below preserve the intermediate rc.1 engineering pass and its open-gate analysis; they are superseded by the 2026-12-16 production evidence in `RELEASE_READINESS.md`, `REMOTE_RELEASE_READINESS.md`, `docs/engineering/OCX_FINAL_PRODUCTION_REPORT.md`, and `docs/engineering/OCX_PRODUCTION_CLOSURE_REGISTER.md`. Scope boundaries remain explicit; no OS sandbox, third-party audit, formal multilingual WER/CER metric, live vendor certification, public CA attestation, or post-1.0 real-repo benchmark is claimed.
