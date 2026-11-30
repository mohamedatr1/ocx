> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Reliability and Data Integrity Audit

## Strengths

- SQLite WAL, foreign keys, busy timeout, schema version table, transactional
  migrations and pre-migration `VACUUM INTO` backup (`storage/db.ts`).
- Atomic writes for config/some runtime files; private permissions; `quick_check`
  in doctor; no silent DB reset.
- Index writes occur in a transaction; full-build durability is reduced only for
  the derived index and restored afterward.
- Quality commands have timeout/output caps; eval workspaces are temporary.
- Update validates manifest/artifact, stages, activates with backup and verifies
  the executable on Unix; Windows schedules a swap after exit.
- Remote state writes use atomic files for devices; runtime/config permissions
  are restrictive.

## Gaps and scenarios

| Scenario | Current behavior | Evidence / risk |
| --- | --- | --- |
| Process crash during index build | SQLite transaction rolls back; derived index may be stale | No crash injection test; full build clears/repopulates inside one transaction |
| Power loss during update | Backup + scheduled swap, but Windows result is not consumed automatically | Update tests cover simulated activation, not actual reboot/crash |
| Migration failure | Transaction rollback + backup; no restore orchestration in code | Need fault-injection test and restore instructions |
| DB corruption | `quick_check` reports; no silent reset | Recovery path exists for doctor; no automated repair |
| File changes during indexing | Stat/read race can produce stale hash/content | No retry/compare; file may change after stat |
| Storage unavailable | Errors surface; partial writes may fail | No simulated ENOSPC/read-only tests |
| Remote disconnect | SSE reconnect/degraded state; REST reload | No physical network/cellular test |
| Concurrent index/watch | single writer; no cross-process lock beyond SQLite busy timeout | Two processes can race; no advisory lock |
| Workflow interrupted | JSON temp+rename; load validates shape | No partial/truncated JSON recovery test |
| Audit log failure | best-effort append, swallowed | Security events can be lost under disk failure |

## Requirements

- Add fault-injection harness: abrupt process termination at enumerate/read/
  transaction/migration/update activation; verify no corrupt DB, no lost source,
  and deterministic recovery.
- Add filesystem edge tests (read-only, ENOSPC, symlinks, junctions, invalid
  encoding, changing files).
- Add a single-writer lock or explicit serialization for index/watch.
- Record evidence artifacts atomically with digest and workflow state.
- Test update result/recovery on Windows; document manual rollback.

**Verdict:** good defensive primitives, **partial** recovery evidence. Do not
claim crash-safe indexing or update recovery until fault injection passes.
