# OCX Migration Plan — Historical Baseline

> **Historical Baseline — Phase 0 planning record, not current OCX 1.0.0 status.** Phase labels, patch references and implementation notes below describe the early migration plan. Current release evidence: [RELEASE_READINESS.md](../../RELEASE_READINESS.md); authoritative patch map: [docs/upstream/local-patches.md](../upstream/local-patches.md).

- Status: Historical Baseline — Phase 0 plan at time of writing; superseded as a status report by the 1.0.0 release record.
- Source: [`docs/OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)
- Target: [`OCX_INDEPENDENT_ARCHITECTURE.md`](OCX_INDEPENDENT_ARCHITECTURE.md)

## Principles

- Small reversible changes; no big-bang rewrite.
- Preserve working CLI/TUI behavior and existing user configuration.
- Fix security/correctness before adding capability.
- Each phase has an observable exit gate; a document alone is not completion.
- Measure performance on a defined host with defined fixtures; record raw JSON.
- Upstream changes remain in `patches/` and are owned/removable.

## Phase 0 — Audit and truth (historical baseline)

**Deliverables:** evolution audit, architecture assessment, migration plan,
performance baseline/results, token/memory/security/UX/release assessments,
master tracker.

**Exit gate:**

- P0 defects from the audit are recorded with evidence.
- Baseline benchmarks are reproducible commands, not fixed marketing numbers.
- Existing docs are reconciled or explicitly marked stale.

## Phase 1 — Boundary and safety remediation

**Why first:** the remote command path and production context path are release
blockers; architecture migration without these fixes would preserve a security
hole.

Work:

1. Disable/deny remote command-template shell interpolation; require explicit
   approval for any command that can execute host code; add regression tests.
2. Fix the production `symbol` query, stop swallowing database errors, add
   schema/version contract tests, normalize project root between core/index.
3. Include deletions in watch changes; make benchmark setup/cleanup use a temp
   `OCX_HOME`; add benchmark-isolation and deletion tests.
4. Add native build guards for core plugin, `/pair` rename and logo patch, or
   explicitly remove native-mode support.
5. Correct stale architecture/patch docs; fix CLI help mojibake and terminal
   title/exit branding.

**Exit gate:** focused security/context/index tests pass; `bun run check`,
acceptance and TUI tests pass; docs match code; no unconditional native leak.

## Phase 2 — Independent core interfaces (DONE — boundary slice)

Started: versioned `ports/contracts.ts`, contract test and `verify:imports`
service-boundary gate. Remaining: adapter migration and core project-store API.

Work:

- Add `ocx-core` contracts (`OcxContextPort`, `OcxIndexPort`, `OcxMemoryPort`,
  `OcxRouterPort`, `OcxSecurityPort`, `OcxWorkflowPort`).
- Move core-side path/project/SQLite logic into a versioned project-store
  reader.
- Add `ocx-compat-opencode`; route upstream imports through it.
- Convert remote `/api/*` calls to a versioned adapter with fixture drift tests.
- Keep registration patches; add an import-graph gate.

**Exit gate:** no upstream imports outside the compatibility adapter; contract
tests cover each port; existing features remain green.

## Phase 3 — Performance and resource optimization

Work:

- Add phase timing and per-phase memory counters.
- Redesign index writes: total-byte cap, batched/streamed extraction, bounded
  worker pool, prepared batch inserts, FTS keyed by stable IDs, incremental
  refs/test links, WAL-aware cache invalidation.
- Make update/watch genuinely incremental; fix deletion/rename semantics.
- Add cold/warm/update/watch benchmarks at 1k/5k/10k, multi-language, large
  files, and a real upstream checkout; P50/P95, RSS, CPU and DB size.
- Add performance thresholds to acceptance (at least regression budgets).

**Exit gate:** real-repo cold build and peak RSS materially improve against the
recorded 339 s / 1.15 GiB loaded-host baseline; no correctness regression.

## Phase 4 — Token intelligence (IN PROGRESS)

Started: provider profiles, token ledger, LRU cache, hierarchical selector and
structured compression primitives.

Work:

- Make the production context path the benchmarked path.
- Add L1/L2/L3 summaries, dependency/symbol/test/change-aware retrieval,
  deduplication and progressive expansion.
- Add provider tokenizer adapters, conservative fallback, actual-usage
  reconciliation, per-task cost and a token dashboard.
- Build a fixed quality evaluation suite; compare full vs packed with task
  outcomes, not retrieval proxies only.

**Exit gate:** token reduction with no measured quality regression on the
suite; cache invalidation tests; production metrics visible.

## Phase 5 — Memory and project intelligence

Work:

- Add contradiction detection, revalidation, source/failure extraction and
  measurable precision/recall.
- Add `ocx understand` with architecture, entry points, dependencies, tests,
  risks and technical debt; persist incrementally.
- Add project health/drift/debt diagnostics with evidence links.

**Exit gate:** summaries are reproducible from the index; memory changes are
reversible/auditable; no security-policy override.

## Phase 6 — Execution engine and workflow

Work:

- Connect workflow checkpoints to the real runner with tool boundaries.
- Add plan/decompose/risk/estimate, independent review, evidence artifacts,
  verify/seccure gates and safe Git intelligence.
- Enforce human approval for destructive/irreversible actions.

**Exit gate:** end-to-end fixture with interruption/resume and actual command
evidence; no success claim without test/exit-code artifacts.

## Phase 7 — Security hardening

Work:

- Canonical redaction registry for all transports; fail-closed egress policy.
- Audit every remote read/command/approval; SSE project+scope intersection.
- Unbounded upstream file-read cap; private-mode transport hardening.
- OS-level sandbox backend where available; otherwise explicit unavailable.
- Add security regression tests for every finding.

**Exit gate:** all P0/P1 security tests pass; independent review still required
for certification.

## Phase 8 — TUI branding only (DONE; redesign removed)

The full TUI workspace redesign is **removed from scope**. The stable upstream
TUI is retained with OCX branding, palette, terminal title, native-mode
restoration, Ctrl+K alias and Escape completion dismissal. No parallel TUI is
maintained.

**Exit gate:** stable TUI tests pass and branding/patch ownership is verified.

## Phase 9 — Voice and remote validation

Work:

- Human-recorded multilingual/code-switch corpus; WER/CER/uncertainty.
- Fix Linux device selection, macOS/ARM engine paths, TTS feedback, Android
  voice parity.
- Physical-device/cellular/recovery/revocation tests.

**Exit gate:** external evidence recorded; no synthetic-only claim.

## Phase 10 — Certification

- Hosted CI for final commit on supported targets — closed by run `46527195985` (9/9) and hosted six-target build `46520462724`.
- Reproducible build, checksums, SBOM, dependency audit, release notes,
  migration instructions, known limitations.
- Independent security/speech review and public trust channel.
- Only then consider a production claim.

## Dependency order

```mermaid
flowchart LR
  P0[Phase 0 audit] --> P1[Phase 1 blockers]
  P1 --> P2[Phase 2 ports]
  P2 --> P3[Phase 3 performance]
  P2 --> P4[Phase 4 tokens]
  P2 --> P5[Phase 5 memory/intelligence]
  P1 --> P7[Phase 7 security]
  P3 --> P6[Phase 6 execution]
  P4 --> P6
  P5 --> P6
  P6 --> P8[Phase 8 branding]
  P7 --> P8
  P8 --> P9[Phase 9 voice/remote]
  P3 --> P10[Phase 10 certification]
  P4 --> P10
  P9 --> P10
```

## Risks and rollback

- **Remote security fix** could break a legitimate command workflow: gate it
  behind explicit approval and test known commands/aliases.
- **Context fix** could increase prompt size: preserve budget caps and record
  token outcomes.
- **Worker/index rewrite** could change results: keep a correctness oracle
  comparing old/new symbol/ref/test counts on fixtures.
- **Interface extraction** could create import cycles: enforce dependency
  direction with a test.
- **Native guards** could remove an escape hatch: document and test the chosen
  compatibility policy.

Every change must be revertible independently. Database changes require a
migration plus backup; configuration/path changes require aliases/migration.
