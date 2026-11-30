> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Master Roadmap

This is a planning artifact. The owner approved P0 and then P1 implementation
on 2026-11-28. P0 is recorded in `P0_REMEDIATION.md`; the P1 partial slice and
open items are recorded in `P1_REMEDIATION.md`. P1 is not yet fully closed.

## P0 — integrity, security and truth

| ID | Task | Current state | Problem / evidence | Dependencies | Risk | Complexity | Acceptance / testing / rollback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P0-1 | Gate remote command execution | Enabled with default `chat` scope | Host shell interpolation via command templates; contradictory docs. `overlay/packages/cli/src/remote/server.ts`, `SECURITY_HARDENING.md` | None | Critical: paired device can reach host shell | M | Separate `commands` capability + explicit host approval; negative tests for interpolation, cross-project, missing approval. Rollback: disable route/flag. |
| P0-2 | Rebuild and bind release artifacts to source | Stale binary/manifest/checksums | Current binary `dev-usage`/`0052...`; manifest `2d5d376`/`e75b...`; reproducibility unproven | None | High: users cannot verify shipped code | S-M | Clean build from audited commit; regenerate SHA/manifest/SBOM/signatures; gate manifest commit/hash == binary. Rollback: retain old release only if labeled stale. |
| P0-3 | Make verification evidence executable and code-bound | Caller-supplied text/exit code accepted | `workflow done --evidence` defaults exit 0; no tree binding. `workflow.ts`, `state.ts` | P0-2 | High: false “done” | M | Execute or cryptographically bind commands; add HEAD+dirty digest, output digest, environment; stale invalidation. Rollback: keep manual mode labeled unverified. |
| P0-4 | Reconcile security/architecture documentation | Contradictory claims | “No shell route” vs enabled command; “no listener” vs remote listeners; stale tracker | P0-1 | High trust/legal | S | Single policy page with tested matrix; docs check in CI. Rollback: revert docs only. |
| P0-5 | Bound index memory and cancellation | 8.8k: 444 s/1.2 GiB | Serialized parse/write and retained parsed content | Instrumentation exists | High: OOM/resource exhaustion | L | Batch/stream extraction; parsed-byte cap; cancellation checkpoints; fail safely. Tests: 1k/8.8k cold/warm/update RSS budgets. Rollback: feature flag old path. |

## P1 — product quality and independence

| ID | Task | Current state | Problem / evidence | Dependencies | Risk | Complexity | Acceptance / testing / rollback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1-1 | Make production context the benchmarked path | Two paths; estimates | `TOKEN_INTELLIGENCE.md`; production hook caps evidence, packer separate | P0-5 | Medium: stale/low-quality context | M | One context port; provider tokens/usage; L1/L2/L3; cache invalidation; task-quality baseline. Rollback: disable hook by env. |
| P1-2 | Verification impact and stale-evidence tests | Heuristic impact + asserted evidence | `impact()` limitations; no stale tests | P0-3 | Medium: incomplete verification claims | M | Changed-file to check mapping; explicit not-verified; test stale evidence after edit. Rollback: command flag. |
| P1-3 | External repository corpus and fault injection | Synthetic/upstream fixtures only | Test audit gaps | None | Medium: hidden compatibility failures | L | Store revisions/assertions for 8+ ecosystems/sizes; crash/ENOSPC/read-only/concurrent tests; CI artifacts. Rollback: set corpus subset. |
| P1-4 | Remote/Android hardening | Strong crypto, broad host mode | SEC-01, SEC-04, physical/accessibility gap | P0-1 | High | L | Per-root policy, audit for every file/command, SSE boundary tests, accessibility + physical device gate. Rollback: default `filesystem=project`. |
| P1-5 | Isolate upstream adapter | Private Runtime/Spec and `/api` calls | Architecture audit hotspots | P0-1/2 | Medium: upstream drift | L | `ocx-compat-opencode` owns all upstream imports; versioned API fixtures; native matrix. Rollback: compatibility flag/old patches. |
| P1-6 | Watch and incremental correctness | Git polling; no non-git change loop | Index audit; no worker/backpressure | P0-5 | Medium: stale index | M | Reliable watcher, deletion/rename/race tests, CPU/RSS budget. Rollback: polling default. |
| P1-7 | Release/update recovery proof | Strict validator; simulated update only | No crash/power-loss/result-consumption tests | P0-2 | Medium: bricked/rollback failure | M | Fault injection; verify activation result and rollback on Windows/Unix. Rollback: backup retained. |
| P1-8 | Benchmark isolation and DB hygiene | Default index contains temp benchmark projects | `index status` shows `ocx-index-large`, etc. | None | Low-Medium: polluted user DB/evidence | S | Temporary `OCX_HOME`, cleanup assertion, migration/prune documented. Rollback: delete only benchmark project IDs with explicit command. |

## P2 — strategic capabilities

| ID | Task | Current state | Problem / evidence | Dependencies | Risk | Complexity | Acceptance / testing / rollback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P2-1 | Agent adapter interface + second host spike | None | Interop audit | P1-5 | Medium: vendor API drift | L | Versioned adapter; one CLI/MCP integration; capability tests. Rollback: feature flag. |
| P2-2 | Memory automatic observation with review | Proposal/revalidation exist; no capture | Memory audit | P1-1 | Medium: contaminated memory | M | Observe → propose → evaluate → approve; precision/recall and pollution tests. Rollback: proposals disabled. |
| P2-3 | Project DNA/architecture summaries | Index queries only | Missing `ocx understand` | P1-1 | Medium: misleading summaries | M | Deterministic evidence with provenance; eval against human labels. Rollback: presentation-only. |
| P2-4 | Android local voice parity | System recognizer | Voice audit | P1-4 | Medium: privacy/UX inconsistency | L | Local engine path or explicit limitation; review dialog; accessibility. Rollback: keep system path labeled. |
| P2-5 | Public release trust | Project-local key | Release audit | P0-2 | High external | S/L | External key owner, revocation and independent review remain. Hosted CI is green (`46527195985`). Keep signing/review blocked until valid. |
| P2-6 | Independent runtime feasibility prototype | Not implemented | Interop audit | P2-1 | High | XL | Only after stable ports; strict scope, no production promise. Rollback: none needed if spike isolated. |

## P3 — optional improvements

- Richer TUI themes/accessibility and command discoverability.
- Additional voice profiles and TTS improvements after corpus evidence.
- Semantic retrieval experiment with measured quality/latency.
- Multi-agent orchestration/worktree isolation only after verification and
  ownership semantics are trustworthy.
- Plugin API/signing/sandbox only after stable core interfaces.

## Sequencing

```mermaid
flowchart LR
  M0[P0-1..P0-4] --> M1[P0-5 indexing scale]
  M1 --> M2[P1-1..P1-3 context+verification+corpus]
  M2 --> M3[P1-4..P1-6 remote/watch/adapter]
  M3 --> M4[P2 strategic]
  P0-2 --> M5[release trust]
```

Critical path: **P0-1 → P0-2/P0-3 → P0-5 → P1-1/P1-2 → P1-3/P1-4**.
P0-4 documentation/reconciliation and P1-8 benchmark hygiene can run in parallel.
