# OCX Phase 15 — Production Readiness Closure Plan

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Baseline: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests  
Final decision target: evidence-based; production is not assumed.

## Stage A — Reconcile and reproduce

Status: **DONE**.

- Inspected HEAD/worktree, upstream pin, 27 patches, artifact identity.
- Reproduced 270 pass / 0 fail, 1,792 assertions.
- Recorded all Phase 0–14 partials and blockers.

## Stage B — Critical security

Status: **PARTIAL**.

Completed locally:
- DNS validation now pins the validated address to the socket for the default
  `safeFetch` path, preserving URL hostname/SNI and rejecting private addresses;
  integration test uses a controlled local server.
- Final-boundary authorizer, canonical root checks, remote revocation and audit
  redaction from Phases 3/10 remain.
- Claim verification and test coverage are in `OCX_SECURITY_ACCEPTANCE.md`.

Not completed:
- OS sandbox/AppContainer/Job Object/seccomp enforcement;
- race-free Windows handle-based filesystem operations;
- complete prompt-injection taint/provenance;
- proxy-aware pinned egress;
- independent security review.

Production consequence: untrusted project execution remains **not production
supported**.

## Stage C — Runtime reliability

Status: **PARTIAL**.

Completed: bounded retries/classification, attempt timeout, process-tree
termination, cancellation, host recovery, activation lock/concurrency, task
evidence/state.

Not completed: agent-internal tool-effect interception, exhaustive fsync/
disk-full fault injection, multi-writer recovery.

## Stage D — Intelligence

Status: **PARTIAL**.

Completed: task graph, project map detectors, rename/delete correctness,
synthetic 1k/10k/50k budgets, mandatory context, memory expiry.

Not completed: real-repo p50/p95 comparison, model-outcome retrieval evaluation,
global semantic memory, complete language adapters.

## Stage E — Verification and product engineering

Status: **PARTIAL**.

Completed: six verification states, stale evidence, deterministic review/gate,
TUI width/resize tests, prompt completion tests.

Not completed: independent human review, changed-test selection, browser
matrix (terminal product; N/A), full accessibility audit.

## Stage F — Performance

Status: **PARTIAL**.

Completed: repeated synthetic 1k/10k/50k measurements; startup/incremental/
query/RSS; budgets pass. No speculative optimization applied.

Not completed: current real-repository repeatable benchmark and mixed-language
fixtures.

## Stage G — Supply chain and release

Status: **PARTIAL**.

Completed: per-artifact metafiles, bundled graph, SBOM links, six-target local
provenance, hosted six-target build, Android release rebuild. Local build is
signed with the project-local Ed25519 key; hosted assembly lacks the repository
signing secret. License unknowns remain listed.

Not completed: public key ownership/rotation/revocation, independent license
review, physical Android/cellular validation.

## Stage H — Independent final review

Status: **PARTIAL — external input required**.

Local adversarial checks/acceptance are complete. An independent reviewer is
not available.

## Stage I — Release decision

Status: **INTERNAL VALIDATION ONLY**.

The evidence does not support a production-ready or release-candidate promotion
for the high-risk scope. External validation remains blocked.
