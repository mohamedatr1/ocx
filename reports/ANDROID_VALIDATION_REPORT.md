> **Historical record — not current 1.0.0 evidence.** Retained development-cycle evidence from the 0.1.0 / 1.0.0-rc.1 era; current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

> **Rebuild update (2026-11-30):** release APK/AAB were rebuilt from the current `remote/android` source with Gradle 8.9/JDK 17; APK v2 signature verified (cert SHA-256 `4f92e20a…`). Physical-device/cellular validation remains blocked.

# Android validation report

Date: 2026-11-28

## Verified locally

- Android unit/protocol/pairing/screenshot tests pass (15 tests).
- Signed release APK/AAB exist from the RC pipeline.
- Emulator checks previously exercised pairing, host approval, project load,
  network-loss recovery, revocation failure and re-pair.
- Remote auth/contract/capability tests pass on the host side.

## Blocked

- No `adb` in this environment and no physical Android device.
- No cellular/SIM handoff or poor-network validation.
- No real camera/Keystore lifecycle validation.
- No physical-device accessibility/font-scale review.
- No Play distribution/public signing identity.

Emulator/protocol evidence must not be described as physical-device validation.
Use `reports/EXTERNAL_VALIDATION_PROTOCOLS.md` for the physical checklist.
