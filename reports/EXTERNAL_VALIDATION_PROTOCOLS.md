> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# External validation protocols

These are protocols, not results. At protocol publication, no human recording or
physical phone was available. Hosted CI has since passed (`46527195985`); the
hardware and human protocols remain unexecuted.

## Repository/index matrix

| Fixture | Procedure | Pass criteria |
| --- | --- | --- |
| Small repo | 50–200 files, clean git tree; cold build then warm update | status succeeds, symbol counts stable, update only changed paths |
| Large repo | 8,000–20,000 files; isolated `OCX_HOME` | no truncation unless configured, bounded peak RSS, reproducible phases |
| Monorepo | multiple workspaces/languages; run from root and subdirectory | same project key/root; no private-root ingestion |
| Multi-language | JS/TS + Python/Go/Rust fixtures | unsupported languages labelled, no fabricated AST claims |
| Git worktree | linked worktree, changed/untracked files | project key correct; no cross-worktree leakage |
| Concurrent edits | edit during build and during watch | build either includes stable snapshot or reports cancellation; no torn index |
| Corrupted cache | truncate/corrupt index DB | actionable error, no silent empty context; rebuild path documented |
| Interrupted build | SIGINT during read/parse/transaction | process exits, DB remains usable or rebuildable, no partial completion claim |
| Resource exhaustion | low memory/disk, max file/total caps | explicit limit error, no OOM crash, no partial success |
| Offline | disable network; run index, memory, context, verify | all local paths work; network commands fail explicitly |

## Voice protocol

For each language condition (English, French, Algerian Arabic, code-switch):

1. Record consent and speaker metadata.
2. Capture at least 5 speakers × 10 utterances, including technical identifiers.
3. Store references independently; do not derive references from model output.
4. Run at least two models/profiles with fixed decode settings.
5. Measure WER, CER, identifier preservation, deletions, insertions, hallucinated
   text, false rejection, latency, peak RSS and CPU time.
6. Have a second reviewer check a stratified sample.
7. Record environment, model hashes and raw outputs.

No production accuracy claim until this is complete.

## Physical Android checklist

- Fresh install; pair via QR with fingerprint verification.
- Reject a modified QR/key; confirm no credential issuance.
- Kill/restart host and app; reconnect with signed requests.
- Revoke device on host; confirm immediate denial.
- Move from Wi-Fi to cellular and back; verify reconnect and no duplicate sends.
- Background/foreground during a running session.
- Keystore key lifecycle: first use, lock/unlock, process death, reinstall behavior.
- Poor network: high latency, packet loss, captive portal, offline queue.
- Large file preview, sensitive path rejection, folder creation, read-only scope.
- Accessibility/font scale/screen reader and error recovery.

Record device model, OS build, network path, timestamps and screenshots/logs.
