> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Status update (2026-11-30):** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# Release scope and evidence limits

This document prevents checkmarks from becoming unsupported release claims.
Historical tracker: **64/69 complete, 5 open**; see `docs/PLAN_MISSION.md`. P4–P8 progress is recorded in `engineering/audit/` and `reports/FINAL_REPORT.md`; P7 remains externally blocked.
Phase 0 evolution audit reopens P0/P1 engineering defects; see
`docs/OCX_EVOLUTION_AUDIT.md`. The count is not a production-readiness claim.

## Supported and exercised

| Surface | Evidence | Limits |
| --- | --- | --- |
| Windows x64 host | built and exercised on this host | primary local artifact |
| CLI/TUI | unit, contract, completion and acceptance tests | terminal compatibility not exhaustively tested |
| Remote companion | auth, contract, live pinned-OpenCode integration 46 assertions | tunnel depends on external relay |
| Android companion | unit/screenshot/protocol tests; emulator pairing, recovery, revocation and re-pair | emulator only; no physical phone/cellular run |
| Release identity | `version.json`, `verify:identity`, signed APK/AAB | signing key is project-local |
| Index/memory | unit tests (16 index tests), synthetic benchmark, 1,000-file fixture, 8,775-file cold-build measurement, memory lifecycle tests | real cold build 233.9 s historical / 441.9 s loaded; changed-path watch reduces idle rescans only |

## Cross-built but not natively exercised

macOS x64/ARM64 and Linux x64/ARM64 artifacts may be produced by the six-target
build, but they are not verified as natively executed in this environment.
Windows ARM64 is cross-built too. Do not describe them as supported production
surfaces without a native run.

## Known unverified claims

- No OS sandbox is implemented; capability detection is not isolation.
- No independent security or natural-speech review has been performed.
- No public update channel, public revocation service, or independently
  published trust anchor exists.
- Provider token counts remain chars/4 estimates; model-priced input cost is
  estimated from router-policy prices. The packed-context baseline measures
  retrieval sufficiency, not model-answer quality.
- AST call extraction is JS/TS-only; other languages retain heuristic symbol
  extraction. Test links use file conventions/imports, not coverage.
- Automatic model routing and durable workflow integration remain partial
  roadmap items, not production claims.
- Physical Android pairing, camera QR, cellular handoff, and poor-network
  behavior are not verified.
- The 8,775-file real index cold build measured 233.9 s; low-resource and
  warm/idle-RAM behavior are not fully measured. Changed-path watch avoids
  rescans while idle but is not a separate thread-worker pool.

## Verification commands

```text
bun run check
bun run acceptance
bun run bench --runs=3 --files=1000 --unsupported=200
bun run context:bench
bun overlay/scripts/context-quality.ts
OCX_REMOTE_INTEGRATION=1 bun test --cwd upstream/packages/cli test/remote-integration.test.ts
```

Evidence is only claimed when the command was run and its output recorded.
