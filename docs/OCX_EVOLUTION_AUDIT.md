> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical audit (Phase 0).** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Evolution Audit — Phase 0

- Date: 2026-11-27
- Baseline commit: `08820fc3bb`
- Baseline host build: `86825981af` (OCX `1.0.0-rc.1`, OpenCode `2.4.1`)
- Scope: read-only repository audit; no product code was changed in Phase 0.
- Status vocabulary: **VERIFIED**, **PARTIAL**, **MISSING**, **BROKEN**, **BLOCKED**, **UNVERIFIED**.
- Rule applied: a command existing, a unit test passing, or a document claiming a
  property is not proof that the product behavior is complete.

## 1. Executive verdict

OCX is a real product layer, not a mock: the service package is independent,
the command surface is broad, local indexing/memory/voice/security/quality
paths exist, and the host builds and passes its current acceptance suite.
It is **not** yet an independent production-grade AI engineering environment.

The Phase 0 audit found five classes of problems that outrank feature work:

1. **A high-severity remote privilege escalation path.** A paired device with
   the default `chat` scope can submit text into an upstream command template
   that executes `!` shell interpolation without a permission prompt. The
   remote is not safe to describe as “no shell route” until this is fixed.
2. **The shipped context path is partially broken.** The core plugin queries a
   `line` column that does not exist in `symbol_fts`, swallows the error, and
   therefore silently omits symbol evidence in production. The benchmarked
   packer is not the production path.
3. **Large-repository indexing is far from the target.** A current cold index of
   the pinned upstream checkout took **339.15 s** for **8,778 files / 179,773
   symbols**, sampling **1,202,744 KiB** peak RSS. The prior 233.9 s figure is
   already stale.
4. **Several “completed” behaviors are only partial or broken.** Watch mode
   misses deleted tracked files; the benchmark leaves fixture projects in the
   user index DB; native-mode isolation is not maintained; Android voice is not
   the local OCX voice path; branding still leaks `OpenCode` in the terminal.
5. **Evidence is weaker than the release narrative.** Context quality is
   retrieval-only, human voice validation is absent, physical Android and hosted
   CI are not run here, and several security integrations are opt-in or not in
   CI.

**Phase 0 decision:** do not proceed to broad feature work. Land a small P0
security/correctness remediation wave, then execute the migration in focused
phases with measurable gates.

**Phase 1 status (2026-11-27):** partially remediated in
[`OCX_PHASE1_REPORT.md`](OCX_PHASE1_REPORT.md): remote command execution is
disabled, production context symbols/root/WAL cache were fixed, watch deletions
and benchmark isolation were fixed, and a 512 MiB read cap plus the
`OCX_NATIVE` core-plugin guard landed. Native TUI branding/`/pair`, canonical
egress rules, remote file/SSE hardening and worker-based indexing remain open.
This audit's Phase 0 findings remain the historical baseline. Later P0 work
moved remote commands behind the explicit, non-default `commands` scope.

## 2. Method and evidence

Static inspection covered the overlay, patches, pinned upstream integration
points, tests, docs, Android client and release scripts. Read-only execution
included:

| Command / inspection | Result |
| --- | --- |
| `bun run check` | pass; separation, repository, 19-patch ownership and identity |
| `bun run acceptance` | pass in current tree; 270 OCX tests, egress/fuzz, remote auth/contract, CLI/TUI, completion, index and context baselines; Android skipped locally, Android companion PASS in hosted CI |
| TUI typecheck + `test/cli/tui` | 444 TUI tests pass after the OCX logo patch |
| `bun run license:audit --strict` | 18 allowed, 0 review, 0 missing |
| `bun run bench --runs=3 --files=1000 --unsupported=200` | startup P50 280/457/463 ms; index build 5,465 ms; update 2,743 ms; peak RSS 210,220 KiB |
| `bun run context:bench` | 23,224 full-estimate tokens → 43 packed; target recall 1.0; synthetic only |
| Full upstream cold index (temp `OCX_HOME`) | 8,778 files; 179,773 symbols; 339,150 ms internal; 340,437 ms wall; 1,202,744 KiB peak RSS |
| `ocx index build` on this overlay repository | 180 files; 4,993 ms; 273,328 KiB peak RSS |

The full index run was executed while this workstation also hosted the TUI,
remote server and audit jobs. Its absolute number is therefore a **loaded-host
baseline**, not an isolated benchmark. The previous 233.9 s figure was measured
under different conditions; the documentation must stop presenting either
number as a stable universal baseline.

## 3. Product inventory and classification

| Area | Classification | Evidence / limit |
| --- | --- | --- |
| Independent `@opencode/ocx` service package | **VERIFIED** | No upstream imports in `overlay/packages/ocx/src`; package deps are `jsonc-parser`, `minimatch`, `@babel/parser`; boundary is convention-only, not import-graph enforced |
| CLI/TUI host, commands, storage isolation | **VERIFIED** | `ocx` host builds and runs; OCX XDG namespace; `bun run check` and TUI tests pass |
| Prompt completion + next-word/next-prompt | **VERIFIED core / PARTIAL UX** | Predictor/ghost/keymap tests pass; `Right` accepts by default, no dismissal key, no semantic accessibility representation |
| Local voice capture and whisper.cpp | **PARTIAL** | Engine assets only win32-x64/linux-x64; Linux `parecord` ignores selected device; TTS reports success without a player |
| Human voice accuracy evidence | **MISSING / BLOCKED** | Synthetic SAPI/Piper samples only; no human recordings or independent review |
| Project index, symbols, imports, refs, FTS, impact | **PARTIAL** | Functional fixtures and real repo; heuristic symbols beyond JS/TS calls; 339 s cold build; watch deletion bug |
| AST-backed JS/TS call edges | **PARTIAL** | `@babel/parser` call extraction and `call_edges`; only JS/TS, no type-aware call graph |
| Persisted test relationships | **PARTIAL** | `test_links` from file convention/imports; test-query benchmark retained 9/10 targets; not coverage-aware |
| Incremental index/watch | **BROKEN for deletions** | `changedFiles` uses `--diff-filter=ACMR`; deleted tracked paths never reach refresh and remain indexed |
| Production context retrieval | **BROKEN for symbols** | `ocx-context.ts` queries `line` from `symbol_fts`, which has no `line`; error swallowed; test schema masks it |
| Context packer and cost estimate | **PARTIAL** | `packContext` is deterministic but not the production path; chars/4 provider profiles, not tokenizers; WAL-insensitive mtime cache |
| Project memory CRUD/export/import | **VERIFIED** | Store tests pass; provenance, confidence, expiry, secret rejection |
| Adaptive memory/learning | **PARTIAL** | Proposal workflow exists; contradiction detection, revalidation, automatic extraction and measured learning are missing |
| Workflow checkpoints/ownership | **PARTIAL** | State tests pass; not integrated into a real agent runner; no durable end-to-end run |
| Model router policy | **PARTIAL** | Explicit policy and quality threshold tests pass; default automatic routing/classification and historical quality data remain open |
| Security scanner/redaction/audit | **PARTIAL** | Core controls tested; egress rule set is a divergent subset and fails open on unsupported bodies; remote file reads not audited |
| Remote pairing/auth/revocation | **PARTIAL** | Strong cryptographic core and unit tests; live end-to-end test is opt-in/not in CI; physical device blocked |
| Remote command authorization | **BROKEN / HIGH** | `chat` scope can reach upstream command-template shell interpolation without approval |
| Android client | **PARTIAL / BLOCKED** | Build/screenshot/protocol tests; no physical/cellular validation; system RecognizerIntent instead of local OCX voice; accessibility gaps |
| TUI/branding | **PARTIAL** | OCX splash patch; terminal title/exit hint still `OpenCode`; CLI help mojibake; 3 completion integration tests |
| Offline-independent architecture | **PARTIAL** | Core service clean; CLI/core/TUI adapters tightly coupled to private upstream internals and 16 chained patches |
| Hosted CI / clean-checkout evidence | **PASS** | GitHub Actions run `46527195985`, 9/9 jobs at `4b9aaacf19`; hosted six-target build `46520462724` |
| Independent security/speech review | **BLOCKED** | None performed |

## 4. Architecture assessment

### What is sound

- The pinned-upstream, overlay-and-patch build is reproducible and gated by
  separation, patch ownership and identity checks.
- OCX business services are isolated in `overlay/packages/ocx`; this is the
  correct place to grow an independent core.
- SQLite schemas are versioned and backed up before migration.
- The host is a single compiled binary with no mandatory GUI/cloud runtime.

### Coupling that prevents independence

- The CLI is not adapter-only. The remote service is roughly 1.5k lines inside
  `packages/cli`, plus roughly 0.9k lines of service/store; the TUI plugin is
  over 1.2k lines. Architecture docs still describe a thin extension layer.
- Every command family depends on private upstream `Runtime`/`Spec` types and a
  patched handler map. Seven patches are registration edits; patches 0009 and
  0012–0015 are chained through the map inserted by 0005.
- Core context/egress/router behavior is inserted through experimental core
  hooks and direct SQLite reads. The core plugin duplicates OCX path/project
  logic and schema assumptions rather than calling a versioned OCX API.
- Remote depends on internal `/api/*` routes and the service file format; the
  version gate checks only major/minor, so 2.4.x route changes can pass.
- Native-mode isolation is false: the core plugin, TUI `/pair` rename and OCX
  logo patch are unconditional. A plain upstream-style build receives OCX
  behavior, and `ocx native` loses upstream `/pair`.
- Architecture docs claim “no new listener”; remote starts public and loopback
  admin listeners. This is a documentation/trust defect independent of the
  listener’s security controls.

### Required interfaces (target, not implemented)

1. `OcxContextPort`: versioned read-only evidence query with root normalization,
   schema check, cache invalidation and provenance.
2. `OcxIndexPort`: build/update/watch jobs with progress, cancellation and
   bounded resources.
3. `OcxMemoryPort`: capture, propose/evaluate/compare/approve/apply, expiry,
   revalidation and audit.
4. `OcxRouterPort`: capability snapshot, benchmark history, policy decision and
   fallback explanation.
5. `OcxSecurityPort`: canonical redaction, secret scan, approval decisions and
   audit events for every transport.
6. `OcxWorkflowPort`: durable phases, tool execution, verification evidence and
   human approval boundaries.
7. `OcxHostAdapter`: the only package allowed to import upstream internals or
   patch upstream files; native builds must be behaviorally guarded.

See `docs/architecture/OCX_INDEPENDENT_ARCHITECTURE.md` and
`docs/architecture/OCX_MIGRATION_PLAN.md`.

## 5. Performance and resource baseline

Measured on Windows 11 x64, Bun 1.4.5, with the host TUI/remote/audit workload
present:

| Measurement | Current value |
| --- | ---: |
| 1,000-file index build | 5,465 ms |
| 1,000-file incremental update | 2,743 ms |
| 1,000-file peak RSS | 210,220 KiB |
| Version/doctor/index-status P50 | 280 / 457 / 463 ms |
| 8,778-file cold build | 339,150 ms internal (340,437 ms wall) |
| 8,778-file peak RSS | 1,202,744 KiB |
| 8,778-file symbols | 179,773 |
| Previous recorded 8,775-file baseline | 233.9 s (not comparable; different host load and code) |

The dominant cost is a sequential, single-process build: enumerate, stat, read
and hash, regex+AST parse, and SQLite insert/ref resolution largely one file at
a time. The builder retains parsed text and extracted structures for changed
files, and the real-repo RSS shows the cost. FTS deletes use unindexed
`project_id`/`path` predicates. `index update` still enumerates/stats the whole
tree, reloads all known symbol names and rebuilds all test links. The watch path
avoids enumeration but inherits those costs and misses deletions.

There are no phase timings, cold/warm separation, CPU samples, DB-size/FTS
growth measurements, or performance gates in acceptance. The benchmark also
pollutes the default index database because cleanup is a non-interactive no-op;
the Phase 0 run left fixture projects in the user DB (17 at last count).

## 6. Token/context intelligence

Current state:

- Production `contextFromDatabases` caps 6 files, 8 symbols, 4 memories and
  6,000 estimated tokens. It labels evidence untrusted and computes a cache key.
- The symbol query is broken (missing `line` column) and errors are swallowed.
- The packer benchmarked by `context:bench` and `overlay/scripts/context-quality.ts`
  is not used by the production context path.
- Token counts are chars/4 or provider-profile estimates, not tokenizer output.
- Cache invalidation uses main DB mtime; WAL writes can change only `-wal`,
  so stale context is possible.
- Project keys may differ between a subdirectory session and the git-root index.
- The 10-task quality baseline retained 9/10 required files at an 80-token
  budget, but it measures file retrieval, not model-answer quality.
- No provider tokenizer adapters, actual-usage reconciliation, cache-hit
  metrics, context-expansion trigger, or token dashboard exist.

Phase 3 target: a single production context pipeline with L1/L2/L3 evidence,
versioned cache keys, calibrated provider estimates, actual-usage reconciliation,
quality/regression fixtures and a dashboard. The non-negotiable rule is: never
remove tests/security/verification to save tokens.

## 7. Memory and project intelligence

Memory has real value: project-scoped records, source/commit/confidence/expiry,
verification state, secret rejection, FTS, export/import/delete and a proposal
workflow. Missing for the mission: contradiction detection, revalidation,
automatic extraction from verified successes/failures, adaptive conventions,
and measurable recall/precision/quality. Retrieval is lexical FTS, not semantic.

Project intelligence currently covers symbols/imports/refs/calls/test links and
impact. Missing: project DNA, architecture summaries, entry-point detection,
API/interface awareness, drift/debt/health diagnostics, documentation
consistency, and `ocx understand` (absent from the command surface).

## 8. Security and remote

Verified controls: ECDSA request signing, timestamp/nonce replay defense,
single-use pairing with server proof, scope intersection/capabilities, path
containment and no-follow previews, bounded bodies/streams, loopback-only admin,
revocation and unit coverage for crypto/contract paths.

Highest-risk finding:

- **Remote command → host shell.** `POST /v1/projects/:p/sessions/:s/command`
  is allowed by the default `chat` scope and forwards client text into upstream
  command-template execution. Upstream substitutes user text before evaluating
  `!` shell interpolations; the session command path has no permission prompt.
  A repository-provided command plus a paired phone can therefore execute host
  shell commands. This must be treated as a P0 release blocker.

Additional findings: project `.env`/key files can be read through the default
`files` scope without redaction/audit; SSE filtering can cross project/scope
boundaries; project file reads buffer the upstream response before the 2 MiB
check; egress redaction skips compressed/multipart bodies and swallows errors;
the core egress rule set is a subset of the canonical scanner rules (missing the
AWS secret-key rule and others); audit writes are best-effort; Android private
mode only string-checks CGNAT HTTP; the live remote integration test is opt-in
and absent from CI.

See `docs/security/SECURITY_HARDENING.md`.

## 9. TUI, voice, branding, Android UX

- Completion core is well tested; UX has accidental acceptance via `Right`, no
  dismissal key, end-of-draft-only default, and no screen-reader semantics.
- Voice is local on Windows/Linux x64, but macOS/ARM engine setup is absent,
  Linux device selection is ignored for `parecord`, TTS feedback lies when no
  player exists, and human voice evidence is missing.
- Android voice is the system `RecognizerIntent`, not OCX’s local whisper
  pipeline; results are appended without review and launch failures are silent.
- Branding is inconsistent: splash logo is OCX, but terminal title/exit hint
  still say `OpenCode`; CLI help has mojibake; Android icon is neon despite a
  document saying neon was rejected; UX docs contradict each other.
- Android accessibility is thin: no semantics roles in main screens, low-contrast
  small text, sub-44dp controls, no TalkBack/font-scale/landscape/tablet tests.

The target TUI design system is specified in `docs/ux/TUI_DESIGN_SYSTEM.md`;
it is not implemented by this audit.

## 10. Test and release evidence gaps

Strong: OCX unit suite, TUI completion tests, remote crypto/contract fixtures,
security redaction/fuzz tests, index/memory/router/workflow unit tests, host
build/version identity.

Weak or missing: native-mode regression tests, remote command-interpolation
authorization, SSE cross-scope tests, project `.env` read/audit tests,
cache-invalidation tests, root-normalization tests, deletion-watch tests,
performance thresholds, Android instrumentation/accessibility/font-scale,
human voice corpus, physical device/cellular, independent review and signing ownership.

The previous “all engineering complete” state is therefore **reopened** for the
P0/P1 defects in this audit. The 64/69 tracker count is not a production claim.

## 11. Prioritized remediation plan

### P0 — security/correctness blockers before new features

1. **Remote command execution:** remove/deny shell-interpolating command paths
   for remote clients or require explicit, scoped approval; add regression tests
   for interpolation, cross-project SSE, file reads and audit.
2. **Production context:** fix the symbol query (join `symbols` or persist line),
   stop swallowing DB errors, add a schema/version contract test, and make the
   production path the benchmarked path.
3. **Index invariants:** include deletions in watch changes, isolate benchmarks
   in temp `OCX_HOME`, fix non-interactive cleanup/pruning, add deletion and
   benchmark-isolation tests.
4. **Architecture truth:** guard native builds (plugin/logo/`/pair`) or state
   explicitly that native mode is unsupported; update stale architecture and
   patch docs.
5. **Resource bound:** add a total-byte cap and bounded extraction pipeline or
   fail safely before the 1.2 GB real-repo RSS becomes a production incident.

### P1 — independence and measured performance

6. Define and enforce the `Ocx*Port` interfaces; move core-side SQLite/path
   duplication behind a versioned read API; isolate upstream `/api` behind a
   versioned adapter.
7. Instrument index phases, worker/concurrency limits and phase timings; make
   update/watch genuinely incremental; add P50/P95, RSS/CPU/DB-size gates.
8. Align token accounting and cache invalidation with the production path;
   add provider adapters and actual-usage reconciliation.
9. Add memory revalidation/contradiction detection and `ocx understand` project
   summaries.

### P2 — UX/voice/remote productization

10. Fix completion dismissal/accessibility and voice device/engine/feedback
    bugs; add Android semantics, dynamic-type, landscape/tablet and keyboard
    tests.
11. Reconcile Android branding and TUI title/help text; add branding tests.
12. Complete physical Android/cellular, human voice corpus and
    independent review gates.

See `docs/OCX_MASTER_TRACKER.md` for phase status and evidence links.

## 12. Decisions and constraints for Phase 1

- Do not start the TUI redesign or large feature expansion before P0 security
  and context/index correctness.
- Preserve the working CLI/TUI and existing user configuration; no package
  rename or storage relocation without migration.
- Keep upstream compatibility isolated in `patches/` and an adapter package;
  do not copy upstream engines into OCX.
- Every Phase 1 change must include focused tests, a measured effect where
  performance is claimed, and a doc update.
- The remote command path is a release blocker, not a “known limitation”.

## 13. Unverified or blocked claims

- Hosted CI execution evidence and clean-checkout run retention: **PASS** (`46527195985`).
- Physical Android device, cellular handoff, real camera/Keystore lifecycle:
  **BLOCKED**.
- Human-verified multilingual/Arabic code-switch voice corpus: **BLOCKED**.
- Independent security/speech review and public trust channel: **BLOCKED**.
- Native six-target execution beyond the recorded CI history: **UNVERIFIED** in
  this environment.
- Exact provider token counts and model-answer quality: **UNVERIFIED**.
- Sandbox isolation: **MISSING/BLOCKED**; capability detection is not isolation.

## 14. Evidence index

- Architecture: `docs/architecture.md`, `docs/architecture/UPSTREAM_ADAPTERS.md`,
  `scripts/apply.ts`, `scripts/verify-separation.ts`, `scripts/verify-patches.ts`,
  `patches/0004–0016`.
- Index/performance: `overlay/packages/ocx/src/index/*`, `scripts/bench.ts`,
  `.cache/ocx-bench.json`, `reports/real-repo-benchmark.md`,
  `docs/testing/performance-baselines.md`.
- Context: `overlay/packages/core/src/plugin/ocx-context.ts`,
  `overlay/packages/ocx/src/context/pack.ts`, `scripts/context-bench.ts`,
  `reports/context-quality-baseline.md`, `docs/architecture/CONTEXT.md`.
- Security/remote: `overlay/packages/ocx/src/security/*`,
  `overlay/packages/cli/src/remote/*`, `overlay/packages/core/src/plugin/ocx-egress.ts`,
  `docs/security/*`, `docs/remote/*`, `reports/security-assessment.md`.
- TUI/voice/Android: `overlay/packages/cli/src/ocx/*`,
  `overlay/packages/ocx/src/voice/*`, `remote/android`, `patches/0016`,
  `docs/voice/*`, `ANDROID_UX_REVIEW.md`.
- Tests/acceptance: `scripts/acceptance.ts`, `.github/workflows/ocx-ci.yml`,
  `artifacts/acceptance.json`, `artifacts/context-baseline.json`.


> **Status note (2026-11-28):** This is the Phase 0 audit snapshot. Counts and build ids below are historical; current progress is in `engineering/audit/P2_PROGRESS.md` through `P8_PROGRESS.md`, `docs/OCX_MASTER_TRACKER.md` and `reports/FINAL_REPORT.md`.

