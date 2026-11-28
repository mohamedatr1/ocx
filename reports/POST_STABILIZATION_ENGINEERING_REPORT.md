# Post-stabilization engineering report

Date: 2026-11-28

## Verdict

**RELEASE CANDIDATE** — improved and revalidated, not production-certified.

## Implemented

1. **Atomic full-index rebuild** (`index/activation.ts`): build in a temporary
   DB, validate, preserve active, rename with one previous generation, recover
   interrupted activation. Tests: 3.
2. **MEMORY journal confined to temporary full rebuild**: 81.2 → 63.6 s on the
   real fixture, transaction 52.6 → 35.3 s. WAL restored; test asserts it.
3. **Watch invalidation**: nanosecond timestamps + bounded content hash.
4. **Dependency policy**: runtime/dev/source-import/license classification.
5. **HTTP/SSE adapter**: conformance-tested; no external vendor.
6. **Acceptance evidence v2**: HEAD/branch/dirty/upstream/command/timestamp.

## Validation

- Full acceptance: **207 pass**, Android **SKIPPED**.
- `bun run check`: 22 patches.
- Six artifacts verified.
- Artifact: `550deecbd9`, host SHA `727f0b2e…`.

## Remaining

External: hosted CI, human voice, physical Android/cellular, independent review,
public trust. Engineering: further transaction/FTS and refs optimization,
bundled dependency graph, production external adapter, OS sandbox, interrupted
full-rebuild fault injection at OS level.
