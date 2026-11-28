# OCX Phase 9 — Voice and Remote Validation Start

- Date: 2026-11-28
- Status: **IN PROGRESS**
- Host build: pending the next build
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

## Not finished

- Human-recorded multilingual/Arabic/code-switch corpus and WER/CER/human review.
- macOS and ARM voice engine assets; engine setup remains manual there.
- Android local OCX whisper parity and transcript review.
- Physical-device/cellular/poor-network validation.
- TTS player availability tests across platforms.

The external voice and physical-device gates remain blocked; no language-quality
or production remote claim is made.
