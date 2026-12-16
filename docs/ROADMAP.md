# OCX engineering roadmap

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).


Status: **historical M0–M13 roadmap; current Phase 0–14 evidence is authoritative**  
Artifact build: `251b3d9a40`; exact acceptance: `251b3d9a40`; 270 OCX tests.  
Final decision: **INTERNAL VALIDATION READY — not production ready**.  
Current evidence: `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.  
Upstream: `4e517ca4987fd57daffef1b47dd16c31c165b114` (`2.4.3`).

## Operating rules for implementation

- Work in independently reviewable milestones; never a broad rewrite.
- Reuse upstream session/provider/compaction/tool infrastructure. OCX builds
  adapters and OCX-owned services, not a second agent runtime.
- Start each milestone from the current baseline; record before/after evidence
  on the same fixture and host profile.
- No feature, security property, benchmark or token saving is claimed until a
  reproducible test or measurement exists.
- Security decisions live in host policy code, never in model instructions or
  client UI alone.
- Every schema/config/database change has a migration and a rollback path.
- Each milestone ends with changed files, tests, measurements, residual risks
  and a next-milestone report.

## Priority rationale

P0 work protects users and makes the vision possible. P1 work makes OCX useful
and maintainable. P2 work improves coverage and polish after the core is sound.

| Wave | Milestones | Why now |
| --- | --- | --- |
| 0 | M0 baseline truth | Existing claims and release evidence drift; every later comparison needs a stable baseline. |
| 1 | M1 security boundaries | Secret egress, capability granularity, Android transport and sandbox truth are release blockers. |
| 2 | M2 adapters, M3 performance | Prevents accidental upstream coupling and establishes budgets before intelligence features. |
| 3 | M4 context, M5 router, M6 project intelligence | Delivers the product's token/intelligence value on top of measured infrastructure. |
| 4 | M7 memory, M8 workflow, M9 quality | Turns intelligence into durable, validated engineering execution. |
| 5 | M10 voice, M11 Android, M12 distribution, M13 validation | Product quality and release evidence. |

## Milestones

### M0 — Baseline truth, CI and release guardrails

**Status:** proposed first implementation; no behavior change intended.  
**Dependencies:** none.  
**Risk:** low.  
**Files/surfaces:** `scripts/`, `docs/`, `.github/workflows/`,
`upstream.lock`, `package.json`, `remote/android/gradle`/test wiring, release
reports. No agent/provider/session behavior changes.

**Why:** current reports and locks disagree; Android/remote are outside CI;
performance claims lack a repeatable harness. Without this, later measurements
and “green” claims are unreliable.

**Tasks**

- [x] M0.0 **Security hotfix before CI work:** recompute the server fingerprint
      from the SPKI in Android pairing, require or pin `s` for non-TLS pairing,
      reject mismatches, and add a malicious-key test vector. Implemented in
      `PairingProof.kt` with passing substitution tests; release evidence remains
      part of M0.
- [ ] M0.1 Add a single machine-readable version manifest covering OCX, upstream,
      Android `versionCode`/`versionName`, protocol version, and release source.
- [x] M0.2 Reconcile `upstream.lock`, package versions, README, final report and
      release readiness; historical M0 note references `414e9610c8`. Current artifact is `251b3d9a40`.
- [ ] M0.3 Add a benchmark harness (`scripts/bench`) for version/doctor/index
      status/startup P50/P95, host RSS where available, and fixture index builds.
- [ ] M0.4 Add Android CI: compile debug/release, protocol tests, screenshot
      tests, APK signature check and artifact hashes. *Debug unit tests and APK
      build are wired; release signing/hash verification remains.*
- [ ] M0.5 Add remote live integration to CI behind a deterministic fake upstream
      or a documented self-hosted job; keep the real pinned test as a required
      release job.
- [ ] M0.6 Add a release evidence manifest containing host and Android artifacts,
      hashes, signature verification and test/benchmark reports.
- [ ] M0.7 Record the current baseline (158 OCX tests, 6 CLI contract tests, 42
      remote assertions, 7+7 Android tests, startup measurements) with environment
      metadata.
- [ ] M0.8 Add artifact-retention/cleanup rules; current `install/bin` retains
      ~3.3 GB of stale binaries.
- [ ] M0.9 Repair release verification: correct the release workflow command,
      enforce `--release` signing/SBOM requirements, verify all six host targets,
      enforce installer manifest signature chain, and add a failing-fixture test.
- [ ] M0.10 Repair release truth defects: semver pre-release ordering
      (`1.0.0-rc.1` → `1.0.0`), upstream status/changelog resolving the pinned
      `upstream/` checkout, and version source consistency.

**Acceptance**

- `bun run check` passes.
- OCX/CLI/remote/Android test jobs run from a clean checkout.
- Version command and release manifest agree on versions/build labels.
- Benchmark harness produces JSON and Markdown on the reference host.
- No production behavior changes beyond corrected metadata.

**Rollback:** revert the M0 commit; generated benchmark/report files are additive
and do not affect runtime.

---

### M1 — Capability policy, secret egress and remote hardening

**Status:** proposed; P0 security.  
**Dependencies:** M0.  
**Risk:** high; requires negative tests and careful migration.

**Tasks**

- [ ] M1.1 Introduce an explicit capability model separate from broad device
      scopes: `fs.read`, `fs.write`, `fs.delete`, `shell.exec`, `network.fetch`,
      `session.control`, `model.switch`, scoped by project/root and approval mode.
- [ ] M1.2 Enforce capability checks server-side on every remote route; add
      deny-by-default tests and step-up approval for destructive actions.
- [ ] M1.3 Add a deterministic pre-provider egress policy/classifier: secret
      assignment/token detection, configurable block/redact/review modes, audit
      event metadata, and tests proving no secret value reaches the provider
      request in enforced mode.
- [ ] M1.4 Define prompt trust boundaries: repository/tool/memory text is
      untrusted data; policy/system instructions are separate; add context
      injection tests for malicious README/tool/memory content.
- [ ] M1.5 Harden Android transport: replace global cleartext permission with a
      documented private-mode policy or TLS; disable/validate redirects; verify
      every URL path; add network-security tests and a release checklist.
- [x] M1.6 Harden remote filesystem operations against TOCTOU/symlink races:
      syntax/policy tests, realpath recheck, no write/delete without explicit
      capabilities; keep project-only default.
- [x] M1.7 Make sandbox capability reporting actionable: verified backend,
      unsupported backend, or explicit `unavailable`; prohibit sandbox claims in
      CLI/UI when isolation is not verified.
- [x] M1.8 Add a signer/update trust design and revocation/rotation procedure;
      do not publish a public trust claim until the key/channel exists.
- [x] M1.9 Add secret-redaction fuzz cases and remote negative/security tests to CI.
- [x] M1.10 Fix `/events` scope to require `sessions`; add per-route scope-matrix
      tests (event leakage currently possible for a projects-only device).
- [x] M1.11 Make policy reload/scope narrowing retroactive for existing devices;
      explicitly invalidate or re-authorize devices; test host-mode escalation.
- [x] M1.12 Bound request bodies before read/authentication and cap pending
      pairings, SSE streams, buffers and pre-auth flood behavior.
- [x] M1.13 Reject invalid/missing device expiry, make `devices.json` writes
      atomic, sanitize device names, surface Keystore encryption warnings and
      remove paired-secret artifacts after expiry.
- [x] M1.14 Exclude OCX/OpenCode config/data/state/cache/tmp roots from indexing
      when a project root contains them; add a private-state fixture test.
- [x] M1.15 Make `config set` validate before persistence and either implement or
      remove dead controls (`models.autoSwitch`, `security.audit`,
      `eval.timeoutMs`, `index.include`); add invalid-config round-trip tests.
- [x] M1.16 Run verification child processes with a documented minimal,
      capability-scoped environment; test that provider/CI secrets are absent.

**Acceptance**

- Pairing identity binding tests reject a malicious key substitution even when
  the QR omits the optional key.
- Capability matrix tests prove each route rejects missing capabilities.
- Secret egress tests prove blocked values are absent from provider payloads.
- Android release uses the hardened network policy and is built/tested in CI.
- Host filesystem project-only default passes all tests; host mode requires
  explicit operator consent.
- No security document claims sandboxing or audit evidence that does not exist.

**Rollback:** keep capability enforcement behind a versioned policy schema;
retain the previous protocol/version adapter for one release window; database
migrations have backups. Disable new capability mode via config only if it
preserves the safe default, never by silently ignoring a failed check.

---

### M2 — OCX compatibility architecture and contracts

**Dependencies:** M1.  
**Risk:** medium; no behavior change intended.

**Tasks**

- [ ] M2.1 Publish an ownership map and ADR series for OCX runtime, sessions,
      context, router, intelligence, memory, security, voice, remote, Android.
- [ ] M2.2 Define versioned OCX event and remote protocol schemas; generate or
      share DTOs with Android and add compatibility fixtures.
- [ ] M2.3 Define the upstream adapter boundary: command registration, TUI
      plugin hooks, model catalog, event stream and compaction hooks.
- [ ] M2.4 Add compatibility tests for supported upstream minor and patch policy;
      minimize each patch with an owner and removal condition.
- [x] M2.5 Define migration/rollback policy for config, index, memory, session
      metadata and remote device records.
- [ ] M2.6 Add contract tests that fail on undocumented upstream command/file
      changes.

**Acceptance**

- Every OCX-to-upstream touchpoint is documented and tested.
- Android consumes a versioned protocol description, not ad-hoc duplicated DTOs.
- Upstream update procedure runs in a clean fixture and reports patch drift.
- No new process/package split without measured justification.

**Rollback:** keep adapters behind versioned interfaces; a failed adapter falls
back to the previous native path for one release.

---

### M3 — Performance and resource engineering

**Dependencies:** M0; can start after baseline.  
**Risk:** medium; optimize only measured paths.

**Tasks**

- [ ] M3.1 Profile cold/warm startup, idle RSS/CPU, doctor, session open, tool
      round trip, index build/update/search, voice, remote requests and concurrent
      agents on the 8 GB quad-core reference.
- [ ] M3.2 Set explicit budgets only after baseline: P50/P95 startup, idle RSS,
      index latency/peak RSS, request latency, cache hit rate, package size.
- [ ] M3.3 Replace the index watch full scan with change detection or a bounded
      incremental pipeline; add worker concurrency limits, cancellation and
      backpressure.
- [ ] M3.4 Add cache limits, eviction/invalidation and DB growth/retention rules
      for catalog, retrieval, memory and FTS; expose metrics.
- [ ] M3.5 Lazy-load optional voice/index/model assets and avoid duplicate startup
      imports; measure bundle/runtime impact.
- [ ] M3.6 Reduce Android request volume with conditional requests/coalescing,
      bounded transcript pages and measured render changes; do not omit required
      data to fake speed.
- [ ] M3.7 Add resource tests for huge repositories, large tool output, interrupted
      tasks and concurrent sessions.

**Acceptance**

- Benchmark JSON+Markdown committed with environment metadata.
- No measured P50/P95 regression beyond agreed budget; improvements repeat on the
  same fixture.
- Cancellation/cleanup leaves no runaway child processes, temp files or memory.
- Quality remains unchanged on the representative task suite.

**Rollback:** performance changes are feature-flagged or isolated behind
adapters; caches can be disabled; index schema migrations are versioned and
backed up.

---

### M4 — Context and token intelligence

**Dependencies:** M2, M3.  
**Risk:** high; directly affects answer quality.

**Tasks**

- [ ] M4.1 Instrument the normal OCX/upstream request path with provider-aware
      token/cost accounting and task IDs; never estimate silently.
- [ ] M4.2 Build a task-scoped context assembler using index symbols/imports,
      impact, tests/config, memory and explicit user context, with provenance.
- [ ] M4.3 Add deduplication, stale-source invalidation, progressive loading and
      deterministic compression preserving constraints, identifiers and evidence.
- [ ] M4.4 Label repository/tool/memory context as untrusted; keep policy
      instructions outside retrieved data.
- [ ] M4.5 Add cache keys covering context hash, model, provider, config and
      protocol versions; only cache semantically safe responses.
- [ ] M4.6 Add evaluation comparing full-context baseline against the context
      engine on representative tasks: tokens/task, cost/success, quality,
      regressions, retries and retrieval precision.
- [ ] M4.7 Add an explicit context-expansion path when the model reports missing
      information.

**Acceptance**

- Context engine provably reduces or improves cost without quality regression on
  the approved suite; if it does not, it is not enabled by default.
- Every context item has source/provenance and invalidation behavior.
- Secret/prompt-injection tests cover context assembly.
- No model/provider change can enable retrieval silently.

**Rollback:** context engine is opt-in/feature-flagged; full-context baseline
remains available; caches are disposable.

---

### M5 — Adaptive model router

**Dependencies:** M4 (context/token facts), M0 evaluation harness.  
**Risk:** high; quality regression and data residency.

**Tasks**

- [ ] M5.1 Capability registry: context capacity, tool reliability, latency,
      measured quality, cost, availability, privacy and provider.
- [ ] M5.2 Expand eval tasks beyond trivial fixtures: real repositories,
      deterministic checks, token/cost capture and quality gates.
- [ ] M5.3 Routing policy with explainable decisions, user overrides, budgets,
      privacy restrictions, fallbacks and dry-run.
- [ ] M5.4 Do not route automatically until a model passes the quality gate for
      the task category; keep the current default otherwise.
- [ ] M5.5 Add evaluation for regression, retries, unsupported tools and provider
      failures.
- [ ] M5.6 Surface routing explanation and privacy in CLI/TUI.

**Acceptance**

- Router never changes default behavior without evidence and approval.
- Quality gate is non-inferior on the approved suite; cost/latency tradeoffs are
  reported, not hidden.
- User override/privacy/budget tests pass.

**Rollback:** global and per-task kill switch; previous model policy is stored
versioned; fallback model is explicit.

---

### M6 — Project intelligence

**Dependencies:** M2, M3, M4.  
**Risk:** medium-high; heuristic correctness.

**Tasks**

- [ ] M6.1 Replace/extend heuristic extractors with AST parsers where measured
      beneficial; explicitly mark unsupported languages.
- [ ] M6.2 Add definitions, references, imports, dependency/call graphs, tests
      discovery and configuration/schema relationships with confidence.
- [ ] M6.3 Add hybrid exact/text/symbol retrieval and impact analysis; every hit
      carries file and symbol evidence.
- [ ] M6.4 Add incremental commit-aware invalidation and large-repo indexes.
- [ ] M6.5 Add benchmark fixture corpus and precision/recall checks for retrieval.
- [ ] M6.6 Wire retrieval through M4 context assembler only after quality checks.

**Acceptance**

- Every intelligence result is traceable to files/symbols.
- Unsupported languages are explicit “unsupported”, not silent guesses.
- Large-repo memory/latency stays within M3 budgets.

**Rollback:** keep heuristic index version alongside new AST index; switch by
schema/config; clear and rebuild safely.

---

### M7 — Persistent memory and validated learning

**Dependencies:** M4, M6.  
**Risk:** medium-high; privacy and trust.

**Tasks**

- [ ] M7.1 Complete provenance/confidence/scope/expiry/review metadata and
      project isolation tests.
- [ ] M7.2 Implement Observe → Propose → Evaluate → Compare → Approve → Apply;
      no automatic production behavior from one interaction.
- [ ] M7.3 Add inspection/correction/export/deletion and secret scanning.
- [ ] M7.4 Add retrieval integration with M4, labelled untrusted.
- [ ] M7.5 Measure whether memory improves outcomes; remove or gate if not.

**Acceptance**

- No unapproved memory influences agent behavior.
- Deletion/export/project-isolation tests pass.
- Memory provenance is visible in CLI/TUI.

**Rollback:** disable memory injection without deleting user data; revert schema
with backup.

---

### M8 — Durable workflow and agent orchestration

**Dependencies:** M4, M9 (quality gates can land in parallel).  
**Risk:** high; destructive side effects.

**Tasks**

- [ ] M8.1 Implement durable phases Understand → Plan → Implement → Verify →
      Review → Report with checkpoints and resume.
- [ ] M8.2 Add task state persistence, artifact/evidence tracking and explicit
      approval gates.
- [ ] M8.3 Role separation, file ownership, worktree isolation where measured,
      conflict detection and controlled integration.
- [ ] M8.4 Loop, retry, no-progress, cancellation and honest failure reporting.
- [ ] M8.5 Keep commits/destructive/external side effects user-controlled.

**Acceptance**

- Interrupted task resumes without duplicated destructive actions.
- No-progress/loop limits fire safely.
- Evidence report links changes to checks and approvals.

**Rollback:** tasks remain resumable/abortable; do not auto-merge; revert state
schema with backups.

---

### M9 — Quality gates

**Dependencies:** M0; can parallel M8.  
**Risk:** medium.

**Tasks**

- [ ] M9.1 Define configurable checks for tests/typecheck/lint/format/security/
      secrets/dependency/diff/build/docs.
- [x] M9.2 Changed-file and impact-aware selection with explicit omissions and
      “not verified” status.
- [x] M9.3 Machine-readable evidence reports with timings, commands, hashes and
      environment.
- [ ] M9.4 Integrate approvals and do not run destructive tests or auto-commit.
- [ ] M9.5 Add regression tests for false “passed” outcomes.

**Acceptance**

- Verification cannot report passed when no check executed.
- Omitted checks are visible and block release policy as configured.
- Evidence is reproducible.

**Rollback:** quality policy is config-versioned; previous command remains.

---

### M10 — Voice quality

**Dependencies:** M0, M3; independent.  
**Risk:** medium.

**Tasks**

- [ ] M10.1 Create human-verified English/French/Algerian Arabic/code-switch
      corpus with consent and licensing.
- [ ] M10.2 Measure WER/CER/identifier accuracy/hallucination/false rejection/
      deletion/latency/CPU/RAM/noise.
- [ ] M10.3 Preserve low-confidence words with explicit review instead of silent
      deletion; add uncertainty UI.
- [ ] M10.4 Keep local default; external polish explicit, optional, consent-based,
      and test redaction.
- [ ] M10.5 Publish reproducible benchmark reports.

**Acceptance**

- Human-reviewed corpus available; claims are limited to measured results.
- No silent transcript deletion/hallucination claim without evidence.

**Rollback:** model/profile changes are config-selectable; audio/transcript
retention remains opt-in.

---

### M11 — Android and remote UX

**Dependencies:** M0, M1.  
**Risk:** medium-high; physical/network variance.

**Tasks**

- [ ] M11.1 Add Android CI, release build/signing verification and protocol
      compatibility tests.
- [ ] M11.2 Physical-device matrix: pairing, reconnect, poor network, process
      death, voice, filesystem policy, approvals and notifications. Emulator
      substitute completed; real-device/cellular validation remains required.
- [ ] M11.3 Accessibility/terminal compatibility and command discoverability.
- [ ] M11.4 Pairing/QR verification on real screens and failed-camera fallback.
- [ ] M11.5 Session control/interrupt/agent/model/files UX validation.
- [ ] M11.6 No remote privilege expansion without host policy and tests.

**Acceptance**

- Real devices and poor-network tests pass; APK signature verified in CI.
- No UI claims a capability the host lacks.
- Accessibility and failure states reviewed.

**Rollback:** Android release can be reverted independently; protocol
compatibility window documented.

---

### M12 — Brand, distribution and updates

**Dependencies:** M0, M1, M11.  
**Risk:** medium.

**Tasks**

- [x] M12.1 Standardize identity/version compatibility across host/Android/
      protocol/adapters; preserve upstream attribution.
- [x] M12.2 Publish signed host/Android artifacts, manifests, SBOM, hashes,
      release notes, upgrade/rollback instructions and platform declarations.
- [x] M12.3 Define optional asset distribution without breaking offline use.
- [ ] M12.4 Document trust anchors and update channel; perform naming/trademark
      checks before public claims.

**Acceptance**

- Reproducible, signed release evidence; supported platforms explicit.
- No unverified “audited” or “sandboxed” claim.

**Rollback:** release manifests include previous version; update activation
supports rollback; signing key rotation documented.

---

### M13 — Independent validation and release

**Dependencies:** all prior; final gate.  
**Risk:** high.

**Tasks**

- [ ] M13.1 Build real-repo acceptance suite: large repo, low-resource host,
      interrupted sessions, malformed tool output, network failure, concurrent
      tasks, abuse, prompt injection, path traversal, secret leakage, cache
      invalidation, upgrade/rollback.
- [ ] M13.2 Compare to current release candidate quality/performance.
- [ ] M13.3 Independent human security review and natural-speech review.
- [ ] M13.4 Publish release readiness with completed/blocked/future work.

**Acceptance**

- Every claim has evidence; blocked gates are explicit.
- No release label beyond what tests support.

**Rollback:** release candidate artifacts remain available; upgrade path
reversible.

## Task backlog summary

Phase 0 is complete. The first implementation batch is **M0**, followed by **M1**.
M2–M13 are sequenced by dependency; M10 and M11 can run in parallel after their
prerequisites. No milestone is marked complete until its acceptance evidence is
recorded.

## Approval gate

Phase 0 has not changed production code. Approve **M0** to begin implementation:
version/release truth, benchmark harness, Android/remote CI, and evidence
manifests. M1 must follow before any claim of production-grade security. M4 must
not start before M2/M3 provide stable adapters and measured baselines.
