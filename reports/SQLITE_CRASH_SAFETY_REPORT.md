> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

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

`activation.test.ts`: **6 pass**; `activation-fault.test.ts`: **1 pass** (SIGKILL at each phase)

- Build temp + activate.
- Previous generation retained/restored when active is missing.
- Abandoned corrupt temp is removed without replacing active.
- Injected failure before activation leaves active intact.
- Injected failure between renames restores previous.
- Injected failure after activation leaves a healthy active index.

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

## OS-level interruption evidence

Windows host, isolated `OCX_HOME`, active index 8,809 files / 180,238 symbols:

1. Built a complete index (activation succeeded).
2. Started a second full rebuild and force-killed the OCX process at ~5 s.
3. Active `index.db` retained 8,809 files / 180,238 symbols and
   `PRAGMA quick_check = ok`.
4. `.rebuild` + `.rebuild-journal` remained; `ocx index status` removed them and
   continued serving the active index.
5. Journal cleanup was added (`-journal` for temp/previous) and regression-tested.

A second harness (`scripts/activation-fault-child.ts`) sends SIGKILL to a child
process at each activation phase: snapshot, build, checkpoint, before-activate,
after-previous, and after-activate. Recovery leaves a readable active index in
every case. This is actual process termination, not a mock.

Disk-full injection remains open.

## Limits

- Forced process-kill/disk-full injection was not implemented; failures are
  simulated through file-state tests, not OS-level fault injection.
- Windows rename can fail if another process holds the active DB open; the code
  restores previous and reports activation failure, but long-lived concurrent
  readers are not coordinated by a lock service.
- `.previous` doubles temporary disk usage during rebuild.
- A crash during the two-rename activation window is handled on next recovery,
  not atomically by the filesystem.
