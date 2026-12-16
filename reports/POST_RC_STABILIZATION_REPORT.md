> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical report.** Current status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `reports/FINAL_REPORT.md`.

# Post-RC engineering stabilization report

Date: 2026-11-28  
Baseline: OCX `1.0.0-rc.1`, host build `7cbbd386dd`, source `a86b15a5f8c6a5c4401445abcc0ac052cb912c33`  
Upstream: `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`)

## Verdict

The release remains a **release candidate**. One focused index-memory fix landed;
full acceptance was rerun on the current worktree and passed. Hosted CI is green
(run `46527195985`); human voice validation, physical Android/cellular validation
and independent review remain blocked. No production or sandbox claim is made.

## What changed

### Index memory lifetime

Problem: the full-index builder retained every source string, every AST
extraction, and a duplicate extraction map until the write transaction ended.
The real upstream build historically peaked near 1.14 GiB and the transaction
was the dominant wall-time phase.

Root cause: `parsed[]` held full file contents and `extracted` held a second
per-file AST map for the later refs pass.

Minimal fix (`overlay/packages/ocx/src/index/builder.ts`):

- parse each changed file immediately after reading it;
- retain only extracted metadata and an FTS preview capped at 262,144 chars;
- release the full source string before the transaction;
- remove the duplicate `extracted` map; refs use the parsed extraction.

Regression checks: `src/index` tests **20 pass**; full OCX suite **207 pass**.

### Verification evidence identity

`scripts/acceptance.ts` now records:

- HEAD and branch;
- dirty flag;
- upstream commit;
- OCX version;
- per-check command and start time.

Acceptance format version is 2. A previous result now carries its identity; the
current artifact is from clean commit `550deec` with `dirty: false`.

## Release artifact

Six targets were rebuilt from source `414e9610c8` after the index fix. The
standard minify+bytecode build crashed Bun 1.4.5 in the bundler on this 8 GB
host; the opt-in `OCX_BUILD_NO_MINIFY=1`/`OCX_BUILD_NO_BYTECODE=1` fallback
produced a valid package. Host build `414e9610c8`, SHA-256
`5b899fac773df3a354ba89addb48f66e2430424497b909530842446dacd09078`; release
identity verified for all six targets. The fallback disables minification/bytecode; startup and size differences
must be validated separately. The artifact contains the post-RC source.

## Additional hardening

- Added dependency license/reachability policy library and `dependency:policy`
  report; 18 installed packages classified, 2 runtime, 5 dev-only, 11
  not-reached, no runtime license failures.
- Full index builds now use a private temporary DB, validate completion and
  integrity, then activate with a one-generation previous index. Active data is
  untouched on failure.
- Fixed non-git watch invalidation: nanosecond timestamps plus a bounded content
  hash for small files prevent same-tick edits from hiding. Reproduced under the
  parallel suite and verified repeatedly.
- Added generic HTTP/SSE protocol adapter with conformance tests. It is a second
  integration path, not a production-certified external vendor.
- SQLite `temp_store=MEMORY` showed no reliable improvement and was reverted.
- Full-build `journal_mode=MEMORY` reduced real-fixture wall time **81.2 → 63.6 s**
  (transaction 52.6 → 35.3 s), with WAL restored afterward and verified by a
  regression test. The tradeoff is a rebuildable derived index after a crash
  during a full rebuild; incremental builds remain WAL.

## Measurements

Real upstream fixture: 8,803 files, 180,109 symbols.

| Metric | Baseline | Patched |
| --- | ---: | ---: |
| Warm/source total | 115.5 s | 112.3 s |
| Transaction including refs | 101.5 s | 69.5 s |
| Peak RSS (`resourceUsage.maxRSS`) | 1,106,572 KiB | 1,029,072 KiB |
| Files/s | 76.2 | 78.4 |

The ~7% peak-RSS reduction is the defensible memory result. Wall-time change is
within host noise and is not claimed as a speedup. Transaction/FTS remains the
largest bottleneck. See `PERFORMANCE_PROFILING.md` and `MEMORY_ANALYSIS.md`.

## Acceptance

`bun run acceptance` passed all executed checks:

- static checks;
- OCX unit suite;
- core egress;
- fuzz/abuse;
- remote auth/contract;
- CLI contract/TUI;
- prompt completion;
- synthetic index benchmark;
- context baseline.

Android was **SKIPPED** because Gradle is absent. Full details and reproduction:
`ACCEPTANCE_RESULTS.md`.

## Security

No new vulnerability was confirmed. Existing negative tests cover signature,
replay, scope/capability denial, symlink/no-follow behavior, secret redaction and
fuzz cases. Confirmed residual limits: no independent audit, no OS sandbox,
incomplete dependency reachability/license policy, partial prompt-injection
separation, and skipped Windows symlink coverage when privilege is unavailable.
See `SECURITY_HARDENING_REPORT.md`.

## Agent interoperability

The runner consumes the versioned `AgentAdapter` contract. Two integrations were
evaluated: the native upstream loop (exercised by OCX) and the experimental Codex
CLI adapter (mock-tested; live run failed without a usable Codex session). This
does **not** demonstrate independence across two stable production adapters. See
`AGENT_INTEROPERABILITY_REPORT.md`.

## Release trust

The signing chain is real but project-local. No key rotation/revocation service,
independent publisher identity or independent security/speech review exists. Hosted CI is green (`46527195985`). See `RELEASE_TRUST_REPORT.md`.

## Blocked / unresolved

1. Human English/French/Algerian Arabic/code-switch corpus.
2. Physical Android, cellular, Keystore and poor-network validation.
3. Independent accessibility and security/speech review; public trust channel.
4. Dependency reachability and a comprehensive license policy.
5. Two stable independent production-grade agent adapters.
7. Transaction/FTS optimization beyond the memory fix; current cold build remains
   ~112–236 s depending on cache/load.

## Rollback

Revert the index-builder commit and the acceptance-script identity change. The
index schema is unchanged, so no database migration/rollback is required.
Generated index caches can be rebuilt with `ocx index build`.
