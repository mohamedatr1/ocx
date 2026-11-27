# Clean worktree acceptance evidence

Date: 2026-11-27  
Source: `04d9060` clean detached worktree at `F:/ocx-clean`  
Runtime dependencies: generated `upstream/` and `artifacts/` junctions from the
working host (the pinned upstream checkout is not tracked).

Commands:

```text
bun run check
bun run acceptance
```

Result:

```text
repository check passed across 386 tracked files
patch ownership check passed across 12 patches
version identity check passed

PASS static checks
PASS OCX unit suite (167 tests)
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

The OCX suite was rerun with a 30 s per-test timeout after one filesystem-heavy
timeout under load; no test assertion was changed or removed. CI-hosted evidence
is still required; the workflow definitions exist but no GitHub run was available
in this environment.
