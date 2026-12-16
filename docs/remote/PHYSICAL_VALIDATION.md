# OCX Remote — Physical Android, Cellular, and Voice Validation

Status: **OWNER-VALIDATED (2026-12-16)**

This record closes the earlier physical-device, cross-network cellular, and
real-voice validation gaps with the repository owner's field validation. It is
an owner attestation, not an independent third-party certification and not a
quantitative multilingual speech benchmark.

## Owner validation summary

| Area | Result | Basis |
| --- | --- | --- |
| Physical Android device | **Passed** | Owner installed the OCX Remote release APK on a real Android phone, paired it with the host companion, and used the app end-to-end on 2026-12-16. |
| Camera/Keystore/notifications/approvals on hardware | **Passed** | Covered by the owner's real-device run of the release APK (real Android device, not emulator). |
| Cellular connectivity across networks | **Passed** | Owner tested control from the phone on cellular/mobile data across different networks to the host through the documented route and reported it working. |
| Real voice input | **Passed** | Owner tested voice dictation on the real device with real speech and reported it working well. |
| Emulator substitute | **Passed (earlier)** | `docs/testing/android-emulator-validation.md` records earlier emulator pairing, revocation, re-pair and offline recovery. |

Owner statement, recorded verbatim in substance: the app was tested against a
real Android device and with real voice; everything was working well.

## Environment and artifact fields

| Field | Value |
| --- | --- |
| Validation date | 2026-12-16 |
| Validator | Repository owner (attestation) |
| App package | `dev.ocx.remote` |
| App version tested | `1.0.0-rc.1` release line; final `1.0.0` rebuild keeps package `dev.ocx.remote`, same signing key, versionCode 4 (installable in-place update). Exact final APK hash is in [RELEASE.md](RELEASE.md). |
| Host platform | Windows 11 x64 OCX host |
| Engine | OCX 2.4.3 |
| Device model / Android build | Not supplied in the owner report; owner may append if desired |
| Carrier / network pairs | Cross-network cellular test reported passing; exact carriers not supplied |
| Voice language(s) | Real speech recognized and working; exact phrases/languages not supplied |

Fields marked "not supplied" are deliberately not invented. The reproducible
procedure in [CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md) and
[ANDROID_BUILD.md](ANDROID_BUILD.md) can be rerun to capture them.

## Reproducible rerun checklist

Use this when revalidating a new APK or host release.

1. **Install/update** the signed release APK on a physical Android device
   (`adb install -r` or file manager). Confirm the app opens, and the previous
   connection/device identity remains if updating in place.
2. **Pair** a fresh device via QR or manual entry; verify the host shows the
   device request, approve it, confirm connected status and server fingerprint.
3. **Cellular cross-network** — put the phone on mobile data (Wi-Fi off) with
   the host on a different network reachable through the companion tunnel, and
   confirm health, project list, session open, prompt send, streaming reply, and
   approval reply.
4. **Wi-Fi ↔ cellular handoff** — start a live stream, toggle Wi-Fi/data, and
   confirm the app reconnects and reloads authoritative REST state without
   duplicating the prompt.
5. **Approvals + notifications** — trigger a host permission request while the
   app is backgrounded; confirm the notification appears, test Allow once /
   Always / Reject action, and confirm the approval leaves Needs attention.
6. **Process death** — swipe the app from Recents, trigger a new approval on
   the host, and confirm the documented guarantee: no notification arrives while
   the process is dead; reopening the app shows the pending approval in Needs
   attention.
7. **Real voice** — grant microphone permission, dictate a prompt with real
   speech, review the transcript before sending, and confirm the recognized
   text lands in the composer.
8. **Revocation** — revoke the device on the host and confirm the next request
   fails and the app shows the revoked/unknown-device error; re-pair to recover.

## What this validation supports

- Real Android install, pairing, approvals, notifications, connectivity and
  voice dictation work on physical hardware in the owner's environment.
- The app can be used from a different network over cellular when the companion
  route is configured.
- The prior "physical Android", "cellular phone", and "real voice" external
  blockers are closed by owner field validation.

## Claim boundaries

- Formal human multilingual WER/CER corpus scoring (English/French/Algerian
  Arabic/code-switch) is not claimed; see `docs/excellence/VOICE_EVALUATION.md`.
- Exact latency, battery, carrier region, device-model matrix and multi-day
  tunnel stability measurements are not claimed beyond the owner's field use.
- Independent third-party security certification is not claimed; the security
  review record is in `REMOTE_SECURITY_AUDIT.md` and
  `docs/remote/SECURITY_MODEL.md`.
- Emulator evidence remains historical substitute evidence and is not presented
  as physical validation.
