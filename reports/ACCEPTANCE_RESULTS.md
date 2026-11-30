# Acceptance results — post-RC worktree

Date: 2026-11-28  
Source: `711a73950e4f0014a386dd035e7fb8a744f19f99` (clean worktree)  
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
- Identity recorded in the artifact: HEAD `711a7395`, branch `main`, `dirty: false`,
  upstream pin above, OCX `1.0.0-rc.1`.
- The Android suite is **SKIPPED**, not passed; the Android CI job is the only
  substitute and was not executed here.
- The post-RC six-target release was rebuilt from `711a73950e`; host SHA-256
  `59fea22e53735a71853e7f12dcad253bcbec6aa6126ea7354bf9913eed58b1b7`.

## Targeted reruns after post-RC changes

| Suite | Result |
| --- | --- |
| OCX unit suite | 263 pass / 0 fail, 1,765 expectations |
| CLI TUI + remote contract | 11 pass / 0 fail, 71 expectations |
| Security/fuzz | 24 pass / 0 fail, 973 expectations |
| Remote auth + contract | 15 pass / 0 fail, 77 expectations |

## Limitations

- Full acceptance was run on a **clean** worktree at `4d5c4aa`. The published
  The six-target release was rebuilt from `711a73950e`, which includes that code;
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
