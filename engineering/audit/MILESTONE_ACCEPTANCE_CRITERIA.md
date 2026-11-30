> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Milestone Acceptance Criteria

Milestones are small, reversible and independently reviewable. No milestone is
“done” without linked evidence.

## M0 — Truth and safety (P0)

**Scope:** remote command gate, release identity, evidence provenance,
documentation reconciliation.

**Prerequisites:** owner approval; clean checkout; no unreviewed source changes.

**Files likely affected:** `overlay/packages/cli/src/remote/server.ts`,
`overlay/packages/cli/src/remote/store.ts`, `overlay/packages/cli/src/remote/capabilities.ts`, `workflow.ts`, `state.ts`,
`scripts/package.ts`, `version.json`, security/remote docs.

**Required tests:** remote interpolation/interception negative tests; capability
matrix; manifest hash/commit gate; workflow evidence bound to tree digest; docs
consistency check.

**Acceptance:**

- Default device scopes cannot execute shell-interpolating commands.
- Release manifest commit/hash match the built binary and every checksum.
- `workflow done` cannot pass with caller-asserted exit code alone.
- No contradictory security/listener claims in active docs.

**Rollback:** disable command route/flag; retain previous signed artifact only
with an explicit stale label; revert docs. No data migration.

## M1 — Bounded indexing (P0-5)

**Scope:** batch/worker extraction, streaming writes, memory/cancellation
governor, real benchmark gate.

**Acceptance:** 8.8k fixture cold build within agreed budget; peak RSS below
agreed cap; cancellation leaves a consistent index; 1k build/update no
regression; tests pass; benchmark records command/environment.

**Checks:** index correctness tests, crash/cancel injection, `bench` on fixed
fixture, `doctor` integrity.

**Rollback:** keep old builder behind a flag until the new path passes both
correctness and resource gates.

## M2 — Trustworthy verification/context (P1)

**Acceptance:** production context path equals benchmarked path; evidence
contains tree identity, command, output digest and freshness; stale evidence is
rejected; external corpus checks have expected results; no model-quality claim
without a task benchmark.

## M3 — Remote/Android hardening (P1/P2)

**Acceptance:** per-device capability policy tested; every remote file/command
audited; true physical-device pairing/stop/revoke/reconnect and accessibility
matrix pass; tunnel latency recorded; mobile local voice limitation explicit.

## M4 — Adapter and strategic capabilities (P2)

**Acceptance:** one stable `OcxAgentAdapter`; one second-host integration with
documented limitations; no universal compatibility claim. Independent runtime
only as a spike after M2/M3.

## M5 — Release trust (external)

**Acceptance:** independent security review, public key ownership/revocation,
reproducible or explicitly non-reproducible artifact policy, physical
Android/cellular evidence. Hosted CI is green (`46527195985`). Until the
remaining gates are satisfied, release status remains **release candidate**,
not production.

## Parallelization

- M0 documentation reconciliation and M1 benchmark instrumentation can proceed
  in parallel after P0-1/P0-2 decisions.
- M2 external corpus design can begin while M1 optimizes the builder.
- M3 Android fixes can begin after P0-1; physical validation remains external.
- M4/M5 must not displace P0/P1 work.

## Critical path

`P0-1` → `P0-2`/`P0-3` → `P0-5` → `P1-1`/`P1-2` → external gates.
