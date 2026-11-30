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

- Full acceptance: **249 pass**, Android **SKIPPED**.
- `bun run check`: 22 patches.
- Six artifacts verified.
- Artifact: `e364c3c8f5`, host SHA `90b010f7…`.

## Remaining

External: hosted CI, human voice, physical Android/cellular, independent review,
public trust. Engineering: further transaction/FTS and refs optimization,
bundled dependency graph, production external adapter, OS sandbox, interrupted
full-rebuild fault injection at OS level.

## Phase 1: task graph

Dependency-aware task graph with state, evidence and completion gates; CLI starts workflows with `--plan`. See `docs/engineering/OCX_TASK_GRAPH.md`.
