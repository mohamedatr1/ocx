> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Status update (2026-11-30):** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX mission execution plan

Date: 2026-11-28  
Basis: `docs/audit/PHASE0_FORENSIC_REPORT.md`,
`docs/audit/COMPLETION_AUDIT.md`, and the current working tree.  
Rule: a task is complete only when its acceptance evidence exists in the
repository or an external gate is explicitly marked blocked.

## Current reality

**Historical tracker state (superseded): 64/69 tasks, 4 externally blocked.** Context retrieval, provider-priced accounting, packed-context baseline, explicit model policy, AST-backed JS/TS call/test links, changed-path incremental indexing, durable CLI/TUI workflows, memory proposal approval, capability enforcement and license auditing are implemented and tested. The remaining gates are a human-verified voice corpus, accessibility/Android UX review, physical-device/cellular validation, independent security/speech review and a public trust channel; hosted CI is green (`46527195985`). Known engineering limits remain: chars/4 token estimates, retrieval-sufficiency rather than model-answer quality, JS/TS-only AST calls, and no separate worker-thread pool. The product is not production-certified.

**P7/P8 update (2026-11-28):** P7 is explicitly blocked on a human-verified multilingual corpus, independent accessibility/UX review, physical Android/cellular validation and public trust review. P8 is a local TUI UX hardening slice: `/ocx activity`, empty-state recovery, `/ocx doctor` hints and accessible text status. See [`engineering/audit/P7_PROGRESS.md`](../engineering/audit/P7_PROGRESS.md) and [`P8_PROGRESS.md`](../engineering/audit/P8_PROGRESS.md).

**Phase 0 evolution audit correction (2026-11-27):** the audit reopened P0/P1
defects not represented in the checkmark count, including remote command
authorization, the production context symbol query, watch deletion handling and
large-repository resource bounds. Use
[`docs/OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md) and
[`docs/OCX_MASTER_TRACKER.md`](OCX_MASTER_TRACKER.md) as the current engineering
status.

## Priority order

### P0 — Truth, reproducibility and guardrails

1. Replace optimistic roadmap checkmarks with evidence-linked statuses.
2. Run the acceptance suite in CI (GitHub-hosted or equivalent) and retain logs.
3. Add a clean-checkout build/apply/patch/identity/contract gate.
4. Record supported-platform and release-evidence limits; no public trust claim.

**Acceptance:** every “complete” link has a reproducible command or an explicit
blocker; a clean checkout runs the gate.

### P1 — Context and token intelligence integration (implemented; baseline measured)

1. Wire `context/retrieveContext` + `packContext` into the core `context` hook
   with untrusted-source labelling.
2. Add provider-aware token counting/cost and cache keys incorporating index,
   memory, model, protocol and configuration versions.
3. Add task-scoped progressive loading and duplicate/stale elimination.
4. Add context expansion when an agent requests missing evidence.
5. Evaluate against a full-context baseline on representative tasks.

**Status:** Model-priced input cost and model/price cache keys are integrated.
The 10-task baseline retained 9/10 required files at an 80-token budget versus
454 full tokens. Token counts remain chars/4 estimates and the baseline measures
retrieval sufficiency, not model-answer quality.

**Files:** `overlay/packages/core/src/plugin/ocx-egress.ts`,
`overlay/packages/ocx/src/context/*`, core context hooks, eval fixtures.
**Acceptance:** an agent request demonstrably receives retrieved evidence;
tokens/cost/quality are compared; no secret or private-root content is packed.

### P2 — Adaptive router integration (explicit policy integrated; default quality gate open)

1. Consume `routeModel` in the session/model request path behind
   `models.autoSwitch` and explicit user overrides.
2. Enforce privacy/provider allowlists and budget policy before routing.
3. Add evaluation tasks for tool reliability, latency, cost and quality.
4. Persist routing decisions and explanations; add rollback/disable controls.

**Acceptance:** routing changes request model only under configured policy;
quality gate prevents a cheaper model from silently replacing a stronger one.

### P3 — Project intelligence (AST/call/test and changed-path watch integrated)

1. Replace/augment heuristic extraction with an AST parser for supported
   languages; retain explicit unsupported-language behavior.
2. Persist call/dependency/test relationships and coverage-free test links.
3. Make watch incremental with bounded workers, cancellation and backpressure.
4. Benchmark a real large repository and low-resource host; publish before/after.

**Status:** JS/TS calls are parsed with `@babel/parser`; `call_edges` and
`test_links` are persisted; watch refreshes only Git-changed paths and supports
cancellation. Non-JS/TS languages retain heuristic symbol extraction, test links
use file convention/imports, and watch is not a separate thread-worker pool. The
8,775-file cold build remains 233.9 s.

**Acceptance:** traceable file/symbol references for every result; unsupported
languages are labeled; no silent stale index.

### P4 — Durable workflow and orchestration (CLI/TUI + result/ownership integrated)

1. Integrate `workflow/state.ts` into CLI/TUI commands with resume/checkpoints.
2. Enforce file ownership and conflict detection in multi-agent runs.
3. Add loop, retry, no-progress and cancellation controls to the actual runner.
4. Preserve user control of commits, destructive actions and external effects.

**Acceptance:** interrupt/resume and conflict fixtures pass; failed runs are
reported honestly.

### P5 — Memory validated learning

1. Implement Observe → Propose → Evaluate → Compare → Approve → Apply.
2. Store provenance, confidence, scope, expiry and review policy.
3. Never persist secrets or unverified model assumptions.
4. Add correction, export, import, deletion and project-isolation tests.

**Acceptance:** a proposal cannot change behavior until approved; deletion and
export are complete.

### P6 — Security and capability hardening

1. Add fine-grained capabilities (`fs.read`, `fs.write`, `fs.delete`,
   `shell.exec`, `network.fetch`, `session.control`, `model.switch`).
2. Enforce them server-side for every remote route and destructive action.
3. Keep project-scoped filesystem default; add race-resistant file operations.
4. Add dependency reachability/license policy; no unverified sandbox claims.
5. Physical Android/poor-network matrix remains a release gate.

**Acceptance:** deny-by-default capability matrix tests pass; privileged actions
require host policy, not model/client instructions.

### P7 — Voice, UX and release

1. Human-verified English/French/Algerian Arabic/code-switch corpus; measure WER,
   CER, identifiers, hallucination, deletion, false rejection, CPU/RAM/noise.
2. Command palette/search, diff review, activity timeline, accessible states,
   responsive Android layouts and error recovery.
3. Physical-device pairing/revocation/reconnect and poor-network validation.
4. Public signed channel, key rotation/revocation, trademark/naming checks and
   independent review before trust claims.

**Acceptance:** human corpus and independent reviews are either complete or
explicitly blocked; no unsupported production claim.

## Milestone evidence contract

Every milestone report must contain:

- what changed and why;
- files/modules affected;
- commands/tests run and results;
- before/after measurements;
- remaining risks/blockers;
- rollback path.

## Execution policy

- Work in small commits; run the narrowest checks per edit and the acceptance
  suite at integration points.
- Do not mark blocked external gates complete.
- Do not add dependencies or split processes without measurements.
- Preserve OpenCode behavior; adapters stay explicit and tested.
