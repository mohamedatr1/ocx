> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Controlled performance report

Date: 2026-11-28  
Fixture: `upstream/` at `6f0514052a3c859894ad01bb14cc14dda1e44b96`, 8,807 files, 180,211 symbols.  
Host: Windows x64, 8 GB RAM, Bun 1.4.5, loaded workstation.

## Full rebuild

| Run | Journal | Total | Transaction + refs |
| --- | --- | ---: | ---: |
| WAL source | WAL | 81.2 s | 52.6 s |
| MEMORY source | MEMORY | 63.6 s | 35.3 s |

Additional earlier runs were 112.3 s (WAL) and 101.7 s (temp-store experiment);
they are not a controlled median because cache/load changed.

Improvement: **~22%** on the paired WAL/MEMORY source runs, with identical
file/symbol counts on the same fixture. No median/p95 is claimed from two runs.

## Sub-phases (journal build)

- enumerate: 8.7 s
- read: 19.7 s
- parse: 17.7 s
- transaction: 35.3 s
  - refs: 17.9 s
  - calls: 5.1 s
  - symbols: 3.3 s
  - file FTS: 1.1 s
  - optimize: 0.18 s

## Other dimensions

- Peak RSS: 1,029,072 KiB (`resourceUsage.maxRSS`, earlier lifetime-fix run).
- Warm source total: 112.3 s before journal change; not directly comparable.
- Single-file update/search/impact latency: covered by tests, not a controlled
  multi-run latency matrix in this environment.
- Recovery: fault-state tests cover active/temp/previous transitions; no forced
  OS crash or disk-full injection.

## Reproduction

```text
OCX_HOME=<fresh> bun .cache/post-rc/profile-index.ts
```

The cache state and background load must be recorded; this is not an isolated
benchmark lab.
