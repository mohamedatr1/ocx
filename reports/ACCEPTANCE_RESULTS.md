# Acceptance results — final RC source

Date: 2026-11-30  
Source: `d0cdb6c5b01f3bb1398f18eb70f68d5fd9f2f5c4` (clean worktree at full acceptance)  
Artifact build: `7a12c49072`  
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
SKIP Android unit suite (gradle not on PATH)
acceptance passed
```

- Artifact: `artifacts/acceptance.json` (`format: ocx-acceptance`, version 2)
- Recorded identity: HEAD `d0cdb6c5`, branch `main`, `dirty: false`, upstream
  pin above, OCX `1.0.0-rc.1`.
- Android is **SKIPPED**, not passed.
- Six-target release rebuilt from `7a12c49072`; host SHA-256
  `584b353cbf51e8da24d80b07ec0a5e2b6dfa48a70cbb203b34cef0bef91d4e97`.
- Six artifacts verified by `bun run verify:release`; host `ocx version --json`
  reports build `7a12c49072`.

## Unit and targeted evidence

| Suite | Result |
| --- | --- |
| OCX unit suite | 267 pass / 0 fail, 1,771 assertions |
| CLI TUI + remote contract | Current suite passes; Android skipped |
| Security/fuzz | Pass |
| Verification-state engine | VERIFIED/FAILED/NOT_VERIFIED/BLOCKED/SKIPPED/STALE covered |
| Isolation paths/service | Pass; separate `service-ocx.json` and port smoke |

## Limitations

- This is local host evidence, not hosted CI.
- Cross-built macOS/Linux/ARM artifacts were not natively executed here.
- Android was not built/run; Gradle is absent.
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
bun run build --all
bun run package
bun run verify:release
bun scripts/external-validation.ts
```

A release run must require `identity.dirty == false` and retain the acceptance
artifact, CI log URL, commit, upstream pin and artifact hashes.
