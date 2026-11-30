> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Voice and Remote Audit

## Voice

**Implemented locally:**

- Capture via ffmpeg/arecord/parecord; WAV conversion/validation; optional VAD;
  whisper.cpp local transcription; developer/mixed-language normalization;
  hallucination/confidence guards; optional Piper TTS; private temp cleanup.
- CLI `voice` commands and TUI recording/review/retry/discard.
- Downloads are hashed and platform-pinned; no cloud fallback.

**Verified evidence (existing reports):** Windows local microphone + whisper
end-to-end, WER/CER/identifier benchmarks, VAD long sample, TTS. Current audit
did not rerun microphone/audio (no test session); `doctor` reports whisper/piper/
arecord/parecord absent from PATH on this host.

**Limits:** engine assets only win32-x64/linux-x64; macOS requires user engine;
Arabic/dialect human corpus missing; Android uses system `RecognizerIntent`, not
the local OCX whisper pipeline; Android voice review is not equivalent to the
TUI review.

## Remote

**Implemented:**

- Optional companion with public + loopback admin listeners, opt-in tunnel.
- ECDSA P-256 device keys, signed requests, nonce/timestamp checks, single-use
  pairing, server proof, scopes/capabilities, device expiry/revocation.
- Project/session/file/diff/chat routes, SSE, approvals/forms, host filesystem
  mode, Android Compose client.
- Signed Android APK/AAB and protocol fixture.

**Verified:** 20 CLI/remote tests, signed live interrupt/usage test, mock/emulator
history, Android 24 JVM/UI tests. `ocx doctor` shows no live listeners in the
audited state; remote is not running by default.

**Security:** remote command execution can reach upstream shell interpolation
(SEC-01, High). Host filesystem mode exposes all accessible files. Tunnel/private
route is the transport; no response signing or hardware attestation.

**Reliability:** device/pairing state is in memory plus atomic files; rate limits
reset on restart; no durable command approval; reconnection exists but no
physical cellular validation.

**Not tested here:** physical Android, cellular handoff, Keystore lifecycle,
camera QR on device, accessibility, long audio recording, human voice corpus,
macOS/Linux microphone.

## Verdict

Local voice is a credible **partial** product path. Remote has strong
cryptographic fundamentals but an unresolved high-risk command path and broad
host-filesystem mode; Android remains **partial/blocked** for production due to
physical/accessibility validation.
