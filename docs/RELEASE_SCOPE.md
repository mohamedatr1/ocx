# Release scope and evidence limits

This document prevents checkmarks from becoming unsupported release claims.
Current tracker: **59/69 complete, 10 open**; see `docs/PLAN_MISSION.md`.

## Supported and exercised

| Surface | Evidence | Limits |
| --- | --- | --- |
| Windows x64 host | built and exercised on this host | primary local artifact |
| CLI/TUI | unit, contract, completion and acceptance tests | terminal compatibility not exhaustively tested |
| Remote companion | auth, contract, live pinned-OpenCode integration 46 assertions | tunnel depends on external relay |
| Android companion | unit/screenshot/protocol tests; emulator pairing, recovery, revocation and re-pair | emulator only; no physical phone/cellular run |
| Release identity | `version.json`, `verify:identity`, signed APK/AAB | signing key is project-local |
| Index/memory | unit tests, synthetic benchmark, 1,000-file fixture | no real large-repo or low-resource completion claim |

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
- Provider-aware token counting and full-context task-quality comparison are not
  complete.
- Automatic model routing and durable workflow integration are not complete.
- Physical Android pairing, camera QR, cellular handoff, and poor-network
  behavior are not verified.
- Large real-repository performance and low-resource behavior are not measured
  beyond the synthetic fixture.

## Verification commands

```text
bun run check
bun run acceptance
bun run bench --runs=3 --files=1000 --unsupported=200
bun run context:bench
OCX_REMOTE_INTEGRATION=1 bun test --cwd upstream/packages/cli test/remote-integration.test.ts
```

Evidence is only claimed when the command was run and its output recorded.
