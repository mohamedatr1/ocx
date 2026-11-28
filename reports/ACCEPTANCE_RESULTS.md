# Acceptance results — post-RC worktree

Date: 2026-11-28  
Source: `b6c328aaf8fabe20888760872796361c6578015f` (clean worktree)  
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
- Generated: `2026-11-28T22:00:42.992Z`
- Identity recorded in the artifact: HEAD `b6c328a`, branch `main`, `dirty: false`,
  upstream pin above, OCX `1.0.0-rc.1`.
- The Android suite is **SKIPPED**, not passed; the Android CI job is the only
  substitute and was not executed here.
- The post-RC six-target release was rebuilt from `b6c328aaf8`; host SHA-256
  `11957b83cd0923f47fc12a89bee4f07431d4e01198e0e76a9744c42d103266e3`.

## Targeted reruns after post-RC changes

| Suite | Result |
| --- | --- |
| OCX unit suite | 210 pass / 0 fail, 1,585 expectations |
| CLI TUI + remote contract | 11 pass / 0 fail, 71 expectations |
| Security/fuzz | 24 pass / 0 fail, 973 expectations |
| Remote auth + contract | 15 pass / 0 fail, 77 expectations |

## Limitations

- Full acceptance was run on a **clean** worktree at `4d5c4aa`. The published
  The six-target release was rebuilt from `b6c328aaf8`, which includes that code;
  host SHA-256 is recorded above.
- Android was not built/run; Gradle is absent on this host.
- Hosted CI evidence is absent.
- No human voice or physical Android validation.

## Reproducible CI procedure

```text
git checkout <commit>
bun install --frozen-lockfile
bun install --cwd upstream --frozen-lockfile
bun run upstream
bun run apply
bun run check
bun run acceptance
bun run verify:release
```

A release run must require `identity.dirty == false` and retain the acceptance
artifact, CI log URL, commit, upstream pin and artifact hashes.
