> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 9 — Voice and Remote Validation Start

- Date: 2026-11-28
- Status: **IN PROGRESS / BLOCKED** — human corpus, macOS/ARM voice assets, Android local whisper and physical-device validation are missing
- Historical phase build: `414e9610c8`; measurements may predate later fixes
- Voice audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

## Landed

| Fix | Evidence |
| --- | --- |
| Linux Pareto/PipeWire device | `parecord` now receives `--device` and reports the selected device; capture test updated |
| TTS feedback | TUI parses the `voice speak --json` result and reports written-only vs played |
| Android voice failure | launch exception now surfaces a user-visible notice instead of a silent no-op |
| Android offline preference | `EXTRA_PREFER_OFFLINE` requested; still subject to the device recognizer |
| Voice local-only claim | not made for Android; it remains a system recognizer path |

## Android remote fixes

- Stop now uses `chat.running` as the authoritative busy state and clears the
  session's stale busy flag; the red Stop button returns to Send immediately.
- Failed interrupt attempts now surface an error instead of silently doing nothing.
- Removed the extra helper row below the composer to reduce background text
  clutter. The composer retains its primary status controls.

## Remote session creation

Verified the signed remote `POST /v1/projects/{id}/sessions` path against eight
registered host folders, including a repository root, a worktree root, a user
home and a Windows system directory; all returned 201. The Android create dialogs
now stay open on failure, display the host error, and show `Creating...` instead
of silently closing before navigation.

## Remote controls

- Computer files now has “new session here”; the host accepts a validated
  absolute directory and creates the session in that folder.
- Registered OpenCode commands run on the active session through the remote
  chat endpoint. Command templates are trusted host configuration; the device
  must have the `chat` scope.
- Android voice input requests `RECORD_AUDIO`, declares speech-service queries
  and no longer forces offline recognition.
- Stop retries once, then waits for the host session to become idle.
- A persistent chat-header stop bar remains visible while the agent runs or is
  stopping, independent of the keyboard and composer. Its state is separate from
  reconnect `syncing`, so idle refreshes no longer flash the red bar.
- Session token usage and cost are included in the remote DTO, shown in the
  chat subtitle and session status dialog.
- The transcript paints before approvals/forms finish; those panels fill in
  afterward. Live events start before the initial transcript refresh.
- Busy state compares `time.busy > time.idle`, which covers a new run in a
  session that already has a prior outcome. The running bar is driven by that
  state as well as the optimistic prompt flag.
- Stop sends an explicit empty JSON body; OkHttp rejects POST requests without a
  body, which left the host interrupt endpoint unreachable from the phone.
- The chat header has an always-visible Stop action; the red running bar remains
  as status. Home session rows update per project as responses arrive, and
  transcript reloads are coalesced to 1.2 seconds during tool activity.

## Not finished

- Human-recorded multilingual/Arabic/code-switch corpus and WER/CER/human review.
- macOS and ARM voice engine assets; engine setup remains manual there.
- Android local OCX whisper parity and transcript review.
- Physical-device/cellular/poor-network validation.
- TTS player availability tests across platforms.

The external voice and physical-device gates remain blocked; no language-quality
or production remote claim is made.
