# Acceptance results — post-RC worktree

Date: 2026-11-28  
Source: `a86b15a5f8c6a5c4401445abcc0ac052cb912c33` plus post-RC changes (dirty worktree)  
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
- Generated: `2026-11-28T19:50:51.961Z`
- Identity recorded in the artifact: HEAD `a86b15a`, branch `main`, `dirty: true`,
  upstream pin above, OCX `1.0.0-rc.1`.
- The Android suite is **SKIPPED**, not passed; the Android CI job is the only
  substitute and was not executed here.

## Targeted reruns after post-RC changes

| Suite | Result |
| --- | --- |
| OCX unit suite | 198 pass / 0 fail, 1,539 expectations |
| CLI TUI + remote contract | 11 pass / 0 fail, 71 expectations |
| Security/fuzz | 24 pass / 0 fail, 973 expectations |
| Remote auth + contract | 15 pass / 0 fail, 77 expectations |

## Limitations

- Full acceptance was run on a **dirty** worktree. The identity is recorded, so
  the evidence cannot silently certify a different commit, but a clean-commit
  rerun is required for release evidence.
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
