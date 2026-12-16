> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Index reliability report

Date: 2026-11-28  
Index code: `overlay/packages/ocx/src/index/`

## Verified behavior

- **20 index tests** and **202 OCX tests** currently pass.
- Full and incremental builds; deleted files removed; renamed content reuses rows only when the content hash matches.
- Search, symbols, imports, references, call edges, test links, impact and explain fixtures pass.
- Sensitive/private paths and ignored paths are excluded; private-root fixture passes.
- Parse failures are labelled/skipped rather than promoted to confirmed symbols.
- Full builds skip redundant per-path FTS deletes; symbol FTS rows do not multiply.
- FTS preview is bounded to 262,144 chars; a large-file regression test verifies the cap while retaining symbols.
- Index memory lifetime was reduced by parsing changed files before the write transaction and removing duplicate retained AST maps.
- Full rebuilds use a MEMORY journal only for the derived-index transaction and
  restore WAL afterward; the suite asserts restoration. Incremental builds stay WAL.
- Non-git watch signatures retain fractional nanosecond timestamps and a bounded content hash for small files. Windows can report identical timestamps for same-tick writes; the hash closes that gap. Repeated watch/full-suite runs pass.

## Correctness limits

- AST call extraction is implemented for JS/TS; other languages use heuristic symbols/imports.
- Import resolution and refs are confidence-labelled; lexical references are not certain AST edges.
- Windows symlink fixtures can skip when symlink creation privilege is unavailable.
- Case-insensitive filesystem behavior and Unicode normalization are not exhaustively tested.
- Generated/vendor files rely on gitignore/config exclusions.
- Changed parser/index schema invalidation is versioned, but a parser-version-specific cache test is still useful.

## Recovery

A full build is derived state and can be rebuilt. Interrupted builds leave transaction state governed by SQLite; the next build rebuilds incomplete derived data. Corrupt DB diagnostics exist in `ocx doctor --full`; no silent reset is performed.

## Next actions

1. Serialize refs through a bounded temporary table/second pass to lower peak retained memory further.
2. Add parser-version cache invalidation tests.
3. Add Unicode/case-insensitive filesystem and Windows junction fixtures.
