# Android emulator validation evidence

Date: 2026-11-27  
Host build: `dfcaeb5d96`  
App: `dev.ocx.remote` release APK, `1.0.0-rc.1`  
Device: Android 15 (API 35) x86_64 emulator, AEHD hardware acceleration

This run was an **emulator substitute**, explicitly approved for this gate. It
is not physical-phone or cellular evidence.

## Completed

- Installed the release APK on a clean emulator.
- Provisioned/unlocked the emulator user and launched `MainActivity`.
- Manual pairing with the host URL, 12-character code and server fingerprint.
- Host approved the pending device; the phone showed `Connected`,
  `OpenCode 2.4.3`, and 21 projects.
- Opened the `ocx-standalone` project and an existing session; composer,
  project/file/diff surfaces loaded.
- Disabled Wi-Fi/data: the app showed `Reconnecting to host`.
- Re-enabled network and removed emulator delay: the app returned to
  `Connected` and refreshed project state.
- Revoked the device through the host admin route. After relaunch the app
  displayed `Unknown or revoked device`.
- Cleared app metadata, created a fresh offer, re-paired and approved again;
  the app returned to `Connected` with 21 projects.

## Not covered

- Real cellular/Wi-Fi handoff, radio sleep, carrier NAT timeouts.
- Real camera QR scanning and hardware-backed Keystore attestation.
- Human UI/accessibility review on a physical phone.

These remain explicit release limitations; no physical-device claim is made.
The emulator evidence closes the approved substitute gate only.


## Acceptance after emulator validation

The clean worktree acceptance gate passed after the emulator run; Android JVM
tests were skipped locally because Gradle is not on PATH and are covered by the
Android CI job definition. Physical/cellular validation is still not performed.
