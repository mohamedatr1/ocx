# Verification and Completion Architecture

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Status: **PARTIALLY VERIFIED**  
Source: `8574b95` + effective dirty changes; upstream `4e517ca`.

## States

`VERIFIED`, `FAILED`, `NOT_VERIFIED`, `BLOCKED`, `SKIPPED`, `STALE`.

`summarizeVerification` requires at least one required check and every required check to be `VERIFIED`. A skip, block, failure or stale result is never a pass.

## Tree binding

`captureTreeIdentity` records:

- `git rev-parse HEAD`;
- porcelain status;
- `git diff HEAD --binary` (staged + unstaged tracked changes);
- streamed contents of untracked, non-ignored regular files (max 5,000 files, 64 MiB total by default); exceeding the byte limit fails closed instead of skipping content.

The digest is `OCX-TREE1 + commit + statusDigest + diffDigest + untrackedDigest`. A verification result is `STALE` when its recorded tree differs from the current tree. This closes the previous gap where an untracked file edit could leave evidence current.

## Workflow completion gate

`completionReadiness` requires:

- no cancellation;
- at least one successful command/test evidence item;
- no failing evidence;
- exactly one evidence tree, matching the latest workflow tree;
- attached task graph fully ready;
- an approved review whose tree matches the evidence tree.

Task graph completion rules:

- `verified` requires at least one passing evidence item and no limitations;
- `complete` requires at least one explicit limitation and is not considered ready;
- `cancelled` is terminal and not completion.

## Verification independence

NOT VERIFIED. Verification still runs in the same host/process family as implementation. The review record is a structured gate, not an independent reviewer.

## Known limitations

- Commands are executed with the user's privileges unless the optional sandbox path is available and verified.
- No independent verifier or signed attestation exists.
- No current hosted CI evidence is tied to this dirty tree.
- Untracked content hashing is bounded; very large untracked files are represented by size/path markers rather than full content.

## Evidence

- `quality/verification.test.ts`: temp-repo untracked content change (including a same-size large-file edit) changes the tree digest; over-limit content fails closed.
- `workflow/task-graph.test.ts`: evidence, limitations, cancellation.
- `workflow/state.test.ts`: completion gate.
- `bun run check`: 29 patches, identity, import boundary PASS.
