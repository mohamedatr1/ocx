> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Documentation and Engineering Standards Assessment

## Existing documentation

The repository has extensive coverage under `docs/` plus root reports. It is a
strength but also a maintenance liability: multiple documents describe the same
security/remote/performance state and have drifted.

| Document area | Status | Action |
| --- | --- | --- |
| `docs/architecture.md` | Useful overview; stale listener/native claims | Reconcile with remote and adapter reality |
| `docs/architecture/OCX_INDEPENDENT_ARCHITECTURE.md` | Target design, not implemented | Keep as roadmap; never cite as current |
| `docs/security/*` | Detailed, but SEC-01 enabled/disabled conflict | One authoritative policy page and current status |
| `docs/remote/*` | Detailed protocol/security docs; shell/listener contradiction | Add tested capability matrix and approval model |
| `docs/performance/*` | Baselines exist; stale/loaded-host numbers mixed | Separate environment, code state, date; add budgets |
| `docs/testing/*` | Good strategy, but missing external/fault/physical matrix | Add executable corpus manifest and CI gates |
| `docs/release*`, `RELEASING.md` | Good process, local key and no reproducibility | Add artifact identity gate and trust status |
| `docs/audit/*`, phase reports | Historical but contradictory tracker counts | Treat as history; link current audit rather than adding another count |
| `CHANGELOG.md` | Extensive; release/report claims not always current | Keep entries factual; no “complete” without evidence |
| `docs/adr/*` | Useful decisions; verify each has status/owner | Add ADR index and superseded markers |

## Documents to add/keep

- `engineering/audit/*` (this directory): current audit and roadmap.
- `ARCHITECTURE.md` or existing `docs/architecture.md`: one approved current map.
- `ENGINEERING_STANDARDS.md`: coding, testing, evidence, security review rules.
- `PERFORMANCE_BUDGETS.md`: fixtures, environment, P50/P95/RSS/CPU/DB targets.
- `THREAT_MODEL.md`: existing detailed model; keep canonical.
- `SECURITY_POLICY.md`: disclosure, supported versions, severity/SLA.
- `COMPATIBILITY.md`: upstream/agent/platform matrix.
- `RELEASE_PROCESS.md`: identity, signing, reproducibility, rollback.
- `CONTRIBUTING.md` and `ADR/`: already present; enforce ownership and status.

Do not create a second document for the same contract. Replace stale claims at
the source and cross-reference.

## Documentation rules

1. Every security capability claim links to code + a test/command.
2. Every performance number records environment, code identity, fixture, date and
   whether the host was loaded.
3. Every “complete” status links to acceptance evidence or an explicit blocker.
4. Every release artifact is tied to a source commit and hash.
5. Deprecated/superseded docs are marked at the top; do not silently leave
   contradictory statements.
6. No secret values, internal paths, tokens or private user data in docs.

## Ownership

Assign one owner per top-level contract (architecture, security, performance,
release, Android, voice). An audit is not complete until the owner accepts the
roadmap and resolves `OPEN_QUESTIONS.md`.
