# OCX Crash Consistency — Phase 9

Date: 2026-11-30  
Status: **PARTIAL**; activation invariants and OS-process kills are covered;
real disk-full/quota injection and fsync-level faults remain open.

## Activation protocol

`index/activation.ts`:

1. acquire a per-index activation lock (`*.activation.lock`, pid + timestamp);
2. recover any prior interrupted state;
3. snapshot the active DB with `VACUUM INTO` when present;
4. build into `*.rebuild`;
5. run `quick_check`, require completion metadata, checkpoint WAL;
6. checkpoint and health-check the temporary DB again;
7. move the active DB to `*.previous`, then rename the temp into place;
8. retain one previous generation and remove abandoned temp files.

The active index is never replaced until the temp DB passes integrity and
completion checks. A stale lock is recoverable when its pid is dead or older than
10 minutes; an active lock rejects concurrent activation with `index-locked`.

## Fault phases

Test-only hooks cover:

`snapshot`, `build`, `checkpoint`, `before-checkpoint`, `after-checkpoint`,
`before-activate`, `after-previous`, `after-activate`, `before-temp-remove`.

The SIGKILL child harness kills a real process at every listed phase; recovery
then opens the active database and verifies the last-good file/symbol counts.

## Added tests

- concurrent activation is rejected; a stale pid lock recovers;
- ENOSPC-injected build fails without replacing the active index;
- previous generation is restored after an interruption between renames;
- abandoned/corrupt temp data is cleaned without activating;
- healthy new index after post-activation failure remains usable.

## Honest limits

- Disk-full is injected as an `ENOSPC` fault, not exercised on a real disposable
  volume; Windows quota/VHD testing was not available.
- Kill points cover activation phases, not every internal SQLite fsync/rename.
- Permission failure is represented by injected errors, not a restricted OS user.
- Lock liveness uses `process.kill(pid, 0)`; cross-user or pid-reuse edge cases
  remain.
- Recovery is deterministic for tested local states; no multi-writer daemon.
- Concurrent activation is single-host only.
