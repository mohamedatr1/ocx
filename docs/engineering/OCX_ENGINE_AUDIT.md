# OCX Engine Audit — Phase 0

Date: 2026-11-30  
Artifact build: `a08e1b0a38`  
Exact acceptance: `27bff7986727bcae21f1a60025d1954b53300f27`  
Baseline docs: `f79bf57fca`  
Method: source inspection, existing tests, activation/SIGKILL runs, acceptance.
No external penetration testing or independent review was performed.

## Findings

| ID | Severity | Area | Finding | Evidence | Fix / test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| OCE-001 | High | Prompt injection | Final-boundary authorizer and repository/tool/remote injection fixtures exist; full taint tracking from every untrusted string to every tool call is still absent. | `security/authorization.ts`, `security/injection.ts` | complete taint integration | PARTIAL |
| OCE-002 | High | Isolation | Capability matrix is not an OS sandbox; shell/agent execution has host access. | `security/sandbox.ts` reports no verified backend | choose/test Windows/Linux/macOS isolation; refuse sandbox claims without probe | OPEN |
| OCE-003 | High | Crash safety | Activation lock, concurrent rejection, stale-lock recovery, ENOSPC-injected failure and SIGKILL at 10 phases are tested. Real disk-full volume and every fsync/rename remain untested. | `activation.test.ts`, `activation-fault.test.ts` | constrained-volume disk-full and fsync harness | PARTIAL |
| OCE-004 | High | Supply chain | Dependency reachability is manifest/source-derived, not a graph from bundled artifacts. | `dependency-policy.ts`, `reports/dependency-policy.json` | per-target bundler metafile/SBOM; map to package versions | OPEN |
| OCE-005 | High | Agent interoperability | Only native loop + experimental Codex + generic HTTP/SSE conformance are exercised; no real external production vendor. | `ports/http-agent.ts`, `workflow/runner.ts` | integrate one real documented vendor endpoint or keep external blocker | BLOCKED |
| OCE-006 | High | Release evidence | Hosted CI for the final worktree is absent. | acceptance artifact; no hosted run | run CI and retain logs for exact commit | EXTERNAL |
| OCE-007 | High | Voice/Android | No human-verified multilingual corpus and no physical Android/cellular/Keystore validation. | docs/voice; Android tests/emulator only | human corpus + physical-device matrix | EXTERNAL |
| OCE-008 | Medium | Performance | 50k synthetic build is 33.9s p50 / 40.0s p95 at 263 MB; enumerate dominates, transaction/refs are not the largest on that fixture. Real-repository transaction/refs profiling remains open. | `docs/engineering/OCX_PERFORMANCE_EVIDENCE.md`; `scripts/index-scale.ts` | real-repo profile and measured optimization | PARTIAL |
| OCE-009 | Medium | Index scale | Synthetic 1k/10k/50k runs completed (50k: 37.8s, 220.8MB peak RSS, no truncation), but only one run each and no p50/p95. | `scripts/index-scale.ts`, `docs/engineering/OCX_PROJECT_INTELLIGENCE.md` | repeat runs and mixed-language fixtures | PARTIAL |
| OCE-010 | Medium | Language intelligence | AST call extraction is JS/TS-only; other languages use heuristic symbols/imports. | `index/symbols.ts`; docs | label confidence; add language adapters incrementally | PARTIAL |
| OCE-011 | Medium | Planning | Task graph and completion gate implemented; no automatic plan generation or task-level retry policy. | `workflow/task-graph.ts`, `state.ts` | add planner/retry policy | PARTIAL |
| OCE-012 | Medium | Network policy | Central URL/DNS/redirect policy implemented; not yet used by every egress call and DNS is not socket-pinned. | `security/network-policy.ts` | integrate all fetches, pin addresses | PARTIAL |
| OCE-013 | Medium | Filesystem platform | Canonical containment, traversal, junction/symlink, UNC and hardlink tests added; Windows O_NOFOLLOW/TOCTOU remains residual. | `security/path-policy.ts`, `authorization.test.ts` | Windows privilege fixtures, race-safe open | PARTIAL |
| OCE-014 | Low | Android provenance | APK/AAB hashes are reused from the prior pipeline, not rebuilt from this source. | `reports/release-provenance.json` | rebuild Android or keep explicit reused status | EXTERNAL/ENGINEERING |
| OCE-015 | Low | Watch validation | Watch signature is stat/hash based; OS watcher event loss/coalescing is not validated. | `index/watch.ts` | watcher stress/coalescing tests | PARTIAL |
| OCE-016 | Low | Verification | Explicit STALE state and tree-bound evidence tests exist; workflow acceptance still records point-in-time evidence. | `quality/verification.ts` | persist/revalidate workflow evidence | PARTIAL |
| OCE-017 | Low | Dependency policy | License expression parser handles simple SPDX; complex SPDX/exception expressions need tests. | `dependency-policy.test.ts` | add SPDX edge fixtures | PARTIAL |
| OCE-018 | Medium | Execution effects | Host verification effects are journaled and replay-safe; tool effects inside external agents are not intercepted, and approval is a coarse tool-capable gate. | `workflow/effects.ts`, `workflow/runner.ts` | per-tool authorization/proxy or vendor approvals | PARTIAL |

## Severity rationale

- High: release-blocking trust/security/evidence gap, or a failure mode that could
  produce a false success/unsafe action.
- Medium: material correctness/performance/scale gap with a workaround.
- Low: coverage/provenance/documentation gap without a demonstrated exploit.

## Reproduction and validation

- Final acceptance: `bun run acceptance` (263 tests; Android skipped).
- Static: `bun run check`.
- Release: `bun run verify:release`.
- Crash: `activation-fault.test.ts` spawns a SIGKILL child at 10 activation phases; activation lock/concurrency tests also cover interrupted rebuilds.
- Performance: `.cache/post-rc/profile-activation.ts` (Phase 0 baseline).
- Dependency: `bun run dependency:policy`.
- Security: `remote-auth.test.ts`, `remote-contract.test.ts`, fuzz/redaction tests.

## Not claimed

No finding is marked fixed without a regression test. No complete sandbox,
independent security certification, production external-agent support, or
human/physical validation is claimed.
