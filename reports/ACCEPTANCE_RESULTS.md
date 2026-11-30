# Acceptance results — final RC source

Date: 2026-11-30  
Source: `c58279075c1374b95ca621346fae5e74229ec2f3` (clean worktree at full acceptance)  
Artifact build: `3a8f62c081`  
Upstream: `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`)  
Host: Windows x64, Bun 1.4.5

## Full acceptance

Command: `bun run acceptance`

```text
PASS static checks
PASS OCX unit suite
PASS core egress hooks
PASS fuzz and abuse cases
PASS remote auth and contract
PASS CLI contract and TUI
PASS prompt completion
PASS index benchmark
PASS context baseline
SKIP Android unit suite (dedicated Android CI job owns this suite)
acceptance passed
```

- Artifact: `artifacts/acceptance.json` (`format: ocx-acceptance`, version 2)
- Recorded identity: HEAD `c58279075c`, branch `main`, `dirty: false`, upstream
  pin above, OCX `1.0.0-rc.1`.
- Android is **SKIPPED locally**, not passed locally; the hosted Android companion job passes.
- Six-target release rebuilt from `3a8f62c081`; host SHA-256
  `c94de7d41f98e69f576c7395d7b4e5fedd30bc051cad836e75a588329fa3ba03`.
- Six artifacts verified by `bun run verify:release`; host `ocx version --json`
  reports build `3a8f62c081`.

## Unit and targeted evidence

| Suite | Result |
| --- | --- |
| OCX unit suite | 267 pass / 0 fail, 1,771 assertions |
| CLI TUI + remote contract | Current suite passes; Android skipped locally, Android companion PASS in hosted CI |
| Security/fuzz | Pass |
| Verification-state engine | VERIFIED/FAILED/NOT_VERIFIED/BLOCKED/SKIPPED/STALE covered |
| Isolation paths/service | Pass; separate `service-ocx.json` and port smoke |

## Limitations

- This is local host evidence; hosted CI is separately green at `4b9aaacf19` (`46527195985`).
- Cross-target artifacts were host-built and hosted-CI-tested; they were not natively executed on this workstation.
- Android was skipped locally because Gradle is absent from PATH; Android unit tests pass in hosted CI.
- No human voice, physical Android, independent review or external agent.
- The external validation gate remains blocked:
  `reports/external-validation.json`.

## CI procedure for an external runner

```text
git checkout <commit>
bun install --frozen-lockfile
bun run upstream
bun run apply
bun run check
bun run acceptance
bun run build --target=<each of six targets>
bun run package
bun run verify:release
bun scripts/external-validation.ts
```

A release run must require `identity.dirty == false` and retain the acceptance
artifact, CI log URL, commit, upstream pin and artifact hashes.
