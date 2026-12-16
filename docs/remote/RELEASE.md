# OCX Remote release

Status (2026-12-16): **OCX Remote 1.0.0 production release** within the
documented supported scope (owner physical Android/cellular/real-voice
validation passed; independent internal security review pass completed and
findings fixed). See root `RELEASE_READINESS.md`, `REMOTE_RELEASE_READINESS.md`,
`REMOTE_SECURITY_AUDIT.md` and `docs/remote/SECURITY_MODEL.md`.

## Release process

1. Land and test the companion changes.
2. Run `bun run check`, upstream typecheck/tests, and the remote tests:

   ```bash
   bun test --cwd upstream/packages/cli test/remote-auth.test.ts test/remote-contract.test.ts
   OCX_REMOTE_INTEGRATION=1 bun test --cwd upstream/packages/cli test/remote-integration.test.ts
   ```

3. Build host artifacts with the normal six-target release pipeline
   (`bun run build --all --package` locally, or the `ocx-release` workflow).
4. Sign and verify `SHA256SUMS`, publish release notes and compatibility, and
   run `ocx remote doctor` on each supported OS where possible.
5. Test pairing, revocation, tunnel mode and emergency stop against the
   published host binary.
6. On Android: keep `versionCode`/`versionName` consistent with `version.json`
   (currently `4` / `1.0.0`), build `assembleRelease`/`bundleRelease` with the
   owner's release key, verify with `apksigner verify --verbose`, copy the APK
   to `artifacts/ocx-remote-1.0.0.apk`, publish its SHA-256 and signer cert
   SHA-256 (`4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`).
7. Install on a physical device and run the checklist in
   `PHYSICAL_VALIDATION.md` (camera/Keystore, approvals, notifications,
   process death, cellular/handoff, real voice, revocation).
8. Do not commit the keystore, `keystore.properties`, `runtime.json`,
   `server-key.pem`, QR codes or device private material.

## 1.0.0 artifact evidence (2026-12-16)

- Android APK: `artifacts/ocx-remote-1.0.0.apk` — SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`, APK
  Signature Scheme v2 verified, package `dev.ocx.remote`, versionCode 4,
  versionName `1.0.0`, signer certificate SHA-256
  `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`.
- Android unit tests: `:app:testDebugUnitTest :app:assembleRelease` — BUILD
  SUCCESSFUL; 10 test classes / 36 unit tests pass (protocol/URL policy, pairing proof/API,
  parsing robustness, notification contract, stop UI, busy state, interrupt,
  screenshots).
- Host binary (Windows x64): `artifacts/ocx-windows-x64/bin/ocx.exe`, OCX
  `1.0.0` / engine `2.4.3`, SHA-256 `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`; `ocx remote doctor` verified
  after deploy.
- Remote contract/auth tests: 25 pass / 0 fail.
- GitHub Actions workflows `.github/workflows/ocx-ci.yml` (six-OS matrix,
  companion/Android tests) and `ocx-release.yml` (six host targets + signed
  assembly via repository secrets) are ready for the public repository; hosted
  runs occur on the owner's push/tag.

Owner validation: physical Android device, cross-network cellular connectivity
and real voice input passed (`docs/remote/PHYSICAL_VALIDATION.md`). Security
review: `REMOTE_SECURITY_AUDIT.md`.

## Compatibility

- Host: OCX `1.0.0` and pinned engine `2.4.3` (minor gate `2.4`).
- Android protocol: v1; app package `dev.ocx.remote`, versionCode 4.
- If the pinned engine minor changes, rerun the remote contract tests and a
  physical device smoke; treat event/payload changes as breaking until verified.
- Upgrade/rollback/de-registration procedures:
  `docs/remote/COMPATIBILITY_AND_UPGRADES.md`.

## Non-claims

A production release does not imply third-party external audit, OS-level
sandboxing for arbitrary untrusted code, formal multilingual WER/CER accuracy
or live vendor certification. See `RELEASE_READINESS.md` and
`docs/remote/SECURITY_MODEL.md` for the full boundary list.
