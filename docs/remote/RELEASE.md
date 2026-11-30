> **Current status (2026-11-30):** artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, **INTERNAL VALIDATION READY — not production ready**. Canonical evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# Release process

Do not publish externally without explicit owner authorization.

## Host

1. Land and test the companion changes.
2. Run `bun run check`, upstream typecheck/tests, and the remote test suite.
3. Build the OCX host artifacts with the normal six-target release pipeline.
4. Sign and verify `SHA256SUMS`, publish release notes and compatibility.
5. Run `ocx remote doctor` on each supported OS where possible.
6. Test pairing, revocation, tunnel mode and emergency stop against the
   published host binary.

## Android

1. Set `versionCode`/`versionName` consistently with OCX.
2. Build `assembleRelease` and `bundleRelease` with the owner's release key.
3. Verify the APK signature (`apksigner verify --print-certs`).
4. Install a clean build on a physical device; test camera, Keystore, network
   transitions, notifications and deep links.
5. Record screenshots from the running app and a UX review.
6. Publish the APK checksum and signing certificate fingerprint. Play requires
   an AAB and a Play App Signing decision by the owner.
7. Do not commit the keystore or `keystore.properties`.

## Compatibility

- Host: OCX `1.0.0-rc.1` and pinned OpenCode `2.4.1`.
- Android protocol: v1.
- If the host or upstream minor changes, rerun the remote contract tests and
  treat protocol/event changes as breaking until verified.

## Version gates

A release candidate is not a production certification. The external audit,
natural Arabic/English corpus and genuinely different-network control test
remain open until their evidence is attached to the release.
