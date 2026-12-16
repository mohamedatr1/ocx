> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Real-repository index benchmark

Date: 2026-11-27  
Host: Windows x64, Bun 1.4.5, ~8 GiB RAM  
Repository: pinned `upstream/` OpenCode checkout (`git ls-files`: 14,029 paths)

## Result

A fresh index build completed successfully with a temporary `OCX_HOME`:

| Metric | Value |
| --- | ---: |
| Eligible files | 8,775 |
| Indexed files | 8,775 |
| Skipped | 1 |
| Symbols | 179,693 |
| Duration | 233,872 ms |
| Truncated | false |

Command:

```text
cd upstream
OCX_HOME=<temporary> ocx index build --json
```

An earlier attempt under heavier host load exceeded the 600 s harness deadline;
that attempt is not a completion claim. The successful run demonstrates that
the current synchronous build is **functional but too slow** for the mission's
large-repository target. Warm/incremental timing, peak RSS, CPU utilization and
a representative rebuild after edits still need measurement.

## Required remediation

- Add bounded worker-based extraction and prepared SQLite statements.
- Avoid rescanning unchanged files and avoid per-row statement preparation.
- Measure cold and warm build, update-after-edit and memory on the same fixture.
