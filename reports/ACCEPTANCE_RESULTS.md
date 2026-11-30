# Acceptance results — post-RC worktree

Date: 2026-11-28  
Source: `a08e1b0a38017513fdb9f1d8f823e5fdbde07ebd` (clean worktree)  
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
- Generated: `2026-11-28T22:13:58.223Z`
- Identity recorded in the artifact: HEAD `a08e1b0a`, branch `main`, `dirty: false`,
  upstream pin above, OCX `1.0.0-rc.1`.
- The Android suite is **SKIPPED**, not passed; the Android CI job is the only
  substitute and was not executed here.
- The post-RC six-target release was rebuilt from `a08e1b0a38`; host SHA-256
  `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`.

## Targeted reruns after post-RC changes

| Suite | Result |
| --- | --- |
| OCX unit suite | 263 pass / 0 fail, 1,766 expectations |
| CLI TUI + remote contract | 11 pass / 0 fail, 71 expectations |
| Security/fuzz | 24 pass / 0 fail, 973 expectations |
| Remote auth + contract | 15 pass / 0 fail, 77 expectations |

## Limitations

- Full acceptance was run on a **clean** worktree at `4d5c4aa`. The published
  The six-target release was rebuilt from `a08e1b0a38`, which includes that code;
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
