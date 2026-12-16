# OCX Baseline Benchmarks — Phase 0 Historical Baseline

> **Historical Baseline (2026-11-30, Phase 0).** Benchmark figures and patch counts below are historical snapshots; they are not OCX 1.0.0 measurements. Current performance and release evidence: [OCX_PERFORMANCE_EVIDENCE.md](OCX_PERFORMANCE_EVIDENCE.md), [OCX_FINAL_BENCHMARKS.md](OCX_FINAL_BENCHMARKS.md), [RELEASE_READINESS.md](../../RELEASE_READINESS.md).

Date: 2026-11-30  
Historical Phase 0 code: `414e9610c8`  
Current final artifact: `251b3d9a40`; exact acceptance `251b3d9a402b28a8de57f149b0977e085b65dfad`  
Upstream: `4e517ca4987fd57daffef1b47dd16c31c165b114` (`2.4.3`)  
Host: Windows 11 x64, 8 GB RAM, loaded workstation  
Runtime: Bun 1.4.5  
Historical artifact: host build `414e9610c8`, SHA-256 `5b899fac773df3a354ba89addb48f66e2430424497b909530842446dacd09078`

## Test baseline

| Check | Result |
| --- | --- |
| `bun run check` (final) | PASS; 27 patches |
| `bun run acceptance` (Phase 0 snapshot) | PASS; 211 OCX tests; Android SKIPPED |
| Final acceptance | PASS; 270 OCX tests; Android skipped locally, Android companion PASS in hosted CI |
| Index tests | 24 pass |
| Activation + SIGKILL tests | 7 pass |
| Remote auth/contract | 15 pass |
| Security/fuzz | 24 pass |
| Release identity | 6 artifacts verified |

## Real-repository index — current activation path

Command (isolated home):

```text
OCX_HOME=<fresh> bun .cache/post-rc/profile-activation.ts
```

Fixture: `upstream/`, 8,810 indexed files, 180,247 symbols.

| Phase | Time |
| --- | ---: |
| Enumerate | 14.6 s |
| Read | 61.7 s |
| Parse | 18.9 s |
| Transaction (including refs) | 36.7 s |
| Refs | 18.7 s |
| Symbols | 3.9 s |
| Calls | 5.9 s |
| File FTS | 1.3 s |
| Optimize | 0.2 s |
| **Total** | **113.1 s** |

Peak `resourceUsage.maxRSS`: **996,000 KiB**.

This run used a cold temp DB and a loaded filesystem; the earlier warm MEMORY
run was 63.6 s. They are **not** a controlled before/after pair and are not
presented as one.

## Historical comparison

| Run | Total | Transaction/refs | Peak RSS |
| --- | ---: | ---: | ---: |
| Earlier WAL/source | 81.2 s | 52.6 s | — |
| Earlier MEMORY temp | 63.6 s | 35.3 s | — |
| Earlier lifetime-fix | 112.3 s | 69.5 s | 1,029,072 KiB |
| Phase 0 activation | 113.1 s | 36.7 s | 996,000 KiB |

Cache/load differences are not controlled. Median/p95 require repeated runs.

## Crash/fault baseline

- OS SIGKILL at 10 activation phases: **pass** with active/previous recovery and activation locking.
- Windows process kill during a rebuild: active index remained 8,809 files /
  180,238 symbols and `quick_check = ok`; temp/journal recovery succeeded.
- Disk-full: **not tested**.
- Kill at every rename/fsync step: **partial** (fault hooks, not OS stepwise kill).
- Concurrent activation/readers: not tested.

## Coverage gaps

- No controlled 10k/50k-file fixture.
- No p50/p95 from repeated runs.
- Android suite skipped (no Gradle).
- Hosted CI added after this baseline: GitHub Actions run `46527195985` is green (9/9 jobs).
- No human voice/physical Android validation.

## Reproduction policy

Every future optimization must use the same fixture commit, host load, cache
state, journal mode and source revision, and must preserve file/symbol/ref counts.
