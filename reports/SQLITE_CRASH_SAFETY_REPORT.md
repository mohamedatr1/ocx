# SQLite crash safety report

Date: 2026-11-28

## Problem

The full-rebuild optimization used `journal_mode=MEMORY` on the only active
index. A crash could leave the sole index unusable.

## Implemented strategy

`overlay/packages/ocx/src/index/activation.ts` now builds full indexes in a
private `<index>.rebuild` database while the active index remains untouched:

1. Recover any interrupted activation.
2. Snapshot the active DB with `VACUUM INTO` the temporary DB, preserving other
   project indexes.
3. Run the full project rebuild into the temporary DB.
4. Run `PRAGMA quick_check` and require `index_meta` completion metadata.
5. Checkpoint/close the temporary DB and validate it again.
6. Rename active → `<index>.previous`, then temporary → active.
7. Keep `.previous` as one rollback generation; clean abandoned temp/previous on
   the next recovery.

`ocx index build` uses this path; `ocx index update` remains WAL/incremental.

## Tests

`activation.test.ts`: **3 pass**

- Build temp + activate.
- Previous generation retained/restored when active is missing.
- Abandoned corrupt temp is removed without replacing active.

`index.test.ts` asserts journal mode returns to WAL after a build.

## Failure semantics

| Failure | Behavior |
| --- | --- |
| Crash before temp activation | Active index remains |
| Crash after active→previous, before temp→active | Next recovery restores previous |
| Crash after temp→active | Active is healthy; previous is cleaned on next recovery |
| Integrity check fails | Activation refused; active remains |
| Missing completion metadata | Activation refused |
| Abandoned temp | Removed on recovery |
| Active corrupt + previous healthy | Previous restored |

## Limits

- Forced process-kill/disk-full injection was not implemented; failures are
  simulated through file-state tests, not OS-level fault injection.
- Windows rename can fail if another process holds the active DB open; the code
  restores previous and reports activation failure, but long-lived concurrent
  readers are not coordinated by a lock service.
- `.previous` doubles temporary disk usage during rebuild.
- A crash during the two-rename activation window is handled on next recovery,
  not atomically by the filesystem.
