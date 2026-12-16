> **Historical record — not current 1.0.0 evidence.** Retained development-cycle evidence from the 0.1.0 / 1.0.0-rc.1 era; current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`; exact acceptance `251b3d9a40`; hosted CI `46527195985` PASS (9/9); hosted six-target build `46520462724` PASS; local artifacts project-key signed. Physical Android, human corpus, independent review, public signing ownership and real vendor remain blocked. Historical statements below are retained.

> **Historical engineering snapshot (2026-11-28).** Current final status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 263 tests, INTERNAL VALIDATION READY. See `reports/FINAL_REPORT.md`.

# Post-stabilization engineering report

Date: 2026-11-28

## Verdict

**RELEASE CANDIDATE** — improved and revalidated, not production-certified.

## Implemented

1. **Atomic full-index rebuild** (`index/activation.ts`): build in a temporary
   DB, validate, preserve active, rename with one previous generation, recover
   interrupted activation. Tests: 7. SIGKILL at each activation phase covered.
2. **MEMORY journal confined to temporary full rebuild**: 81.2 → 63.6 s on the
   real fixture, transaction 52.6 → 35.3 s. WAL restored; test asserts it.
3. **OS-level interruption proof**: killed a Windows rebuild at ~5 s; active index remained healthy with 8,809 files; recovery removed temp/journal.
4. **Watch invalidation**: nanosecond timestamps + bounded content hash.
5. **Dependency policy**: runtime/dev/source-import/license classification.
6. **HTTP/SSE adapter**: conformance-tested; no external vendor.
7. **Acceptance evidence v2**: HEAD/branch/dirty/upstream/command/timestamp.

## Validation

- Full acceptance: **270 pass**, Android skipped locally; Android companion PASS in hosted CI.
- `bun run check`: 27 patches (current final).
- Six artifacts verified.
- Artifact: `251b3d9a40`, host SHA `c94de7d4…`; signed project-local.

## Remaining

External: human voice, physical Android/cellular, independent review, public trust. Engineering: further transaction/FTS and refs optimization,
bundled dependency graph now partially landed; production external adapter, OS sandbox, interrupted
full-rebuild fault injection at OS level.

## Phase 1: task graph

Dependency-aware task graph with state, evidence and completion gates; CLI starts workflows with `--plan`. See `docs/engineering/OCX_TASK_GRAPH.md`.
