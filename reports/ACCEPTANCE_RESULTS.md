# Acceptance results — final RC source

Date: 2026-11-30  
Source: `27bff7986727bcae21f1a60025d1954b53300f27` (clean worktree at full acceptance)  
Artifact build: `a08e1b0a38`  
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
- Recorded identity: HEAD `27bff798`, branch `main`, `dirty: false`, upstream
  pin above, OCX `1.0.0-rc.1`.
- Android is **SKIPPED**, not passed.
- Six-target release rebuilt from `a08e1b0a38`; host SHA-256
  `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`.
- Six artifacts verified by `bun run verify:release`; host `ocx version --json`
  reports build `a08e1b0a38`.

## Unit and targeted evidence

| Suite | Result |
| --- | --- |
| OCX unit suite | 263 pass / 0 fail, 1,766 assertions |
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
