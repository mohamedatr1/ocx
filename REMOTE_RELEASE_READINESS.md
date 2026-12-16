# OCX Remote release readiness

Date: 2026-12-16  
Release: OCX Remote **1.0.0** for OCX **1.0.0** / pinned engine **2.4.3**
(`4e517ca4987fd57daffef1b47dd16c31c165b114`)

## 1. Verdict

**Production release within the documented supported scope.** All release
gates for OCX Remote 1.0.0 are closed with evidence:

- Owner field validation on a real Android device, cross-network cellular
  connectivity and real voice input passed (2026-12-16; see
  `docs/remote/PHYSICAL_VALIDATION.md`).
- Independent internal security review of companion/protocol and Android was
  completed; all findings fixed with regression tests (`REMOTE_SECURITY_AUDIT.md`).
- Remote hardening, notification delivery guarantees, rate-limit/restart
  behavior, sensitive-scope assessment, compatibility/upgrade/de-registration
  docs and poor-network recovery procedures are complete (see `docs/remote/`).
- Android unit tests, release APK build/v2 signature, host build and remote
  contract/auth tests pass on this tree.

Non-claims retained: no third-party external audit, no OS sandbox claim, no
formal multilingual WER/CER corpus score, no live real-vendor certification,
and no remote terminal/write/Git-mutation/push notification surface (see
`REMOTE_REMAINING_WORK.md` and `docs/remote/SECURITY_MODEL.md`).

## 2. Artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Release APK | `artifacts/ocx-remote-1.0.0.apk` | built and v2-signed, same project signer as prior builds; SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400` |
| Android unit tests | `remote/android/app/src/test` | 10 test classes / 36 unit tests pass on this tree (`:app:testDebugUnitTest`) |
| Host binary (Windows x64 build) | `artifacts/ocx-windows-x64/bin/ocx.exe` | built from this tree; SHA-256 `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`; reports OCX `1.0.0` / engine `2.4.3` |
| Screenshots | `docs/remote/screenshots/` | Robolectric-rendered Compose screens |
| Signing key | `remote/android/keystore/ocx-remote-release.jks` | project-local, gitignored (custody/rotation in `docs/release-signing.md` and `docs/remote/RELEASE.md`) |
| Hosted CI/release | `.github/workflows/ocx-ci.yml`, `ocx-release.yml` | workflows ready for six-target native matrix and signed assembly; push/tag runs on the public repository |

APK signature verified with `apksigner verify --verbose`; signer certificate
SHA-256: `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`
(same key as `1.0.0-rc.1`; updates install in place).

## 3. Gates

| Gate | Status | Evidence |
| --- | --- | --- |
| Pinned engine compatibility (`2.4.x`, tested `2.4.3`) | pass | `assertCompatible`, `/api/info`; contract tests |
| Remote auth/contract unit tests | pass | `remote-auth.test.ts` + `remote-contract.test.ts`: 25 pass / 0 fail |
| Pairing TTL/single-use/reuse/disable/restart | pass | `remote-auth.test.ts` (incl. pairing-disabled invalidation, terminal poll one-time, pre-restart replay rejection) |
| Signed control/revocation/path traversal/cross-project isolation | pass | unit + live integration tests (gated when engine registration present) |
| Companion SSE expiry/policy reload/slot/rate-limit hardening | pass | code + docs; `REMOTE_SECURITY_AUDIT.md` findings C-01…C-13 fixed |
| Android URL policy/pairing proof/protocol/notification/parser tests | pass | `:app:testDebugUnitTest` (ProtocolTest, PairingProofTest, PairingApiTest, ParseToolApprovalTest, NotificationContractTest, ParsingRobustnessTest, ChatStopUiTest, ModelsBusyTest, RemoteApiInterruptTest, ScreenshotTest) |
| Android physical device + Keystore + notifications + approvals | pass | owner field validation 2026-12-16 — `docs/remote/PHYSICAL_VALIDATION.md` |
| Cellular cross-network connectivity | pass | owner field validation 2026-12-16 — `PHYSICAL_VALIDATION.md` |
| Real voice input | pass | owner field validation 2026-12-16 |
| Emulator substitute pairing/recovery/revocation | pass (historical) | `docs/testing/android-emulator-validation.md` |
| Android UI screenshot review | pass | Robolectric screenshots in `docs/remote/screenshots/` |
| Sensitive scope risk assessment | pass | `docs/remote/SENSITIVE_SCOPES.md` |
| Notification delivery guarantees | pass | `docs/remote/NOTIFICATIONS.md` |
| Compatibility/upgrade/de-registration | pass | `docs/remote/COMPATIBILITY_AND_UPGRADES.md` |
| Poor-network recovery procedures | pass | `docs/remote/CONNECTIVITY_TESTING.md` |
| Independent internal security review | pass (internal) | `REMOTE_SECURITY_AUDIT.md` — not a third-party external audit |
| Host `ocx remote doctor` after deploy | pass | engine service, companion, pairing endpoint, devices `ok`; sensitive-scope/host-mode warnings shown as informational |
| Hosted CI on exact public commit | pass | [main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153) and [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780) completed successfully |
| External publication | published | Repository public; [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) published via [OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632) with signed six-target archives, manifests, checksums/signature, public key and SBOM |

## 4. Security/release conditions

1. Keep the companion on loopback or a private/tailnet route unless tunnel mode
   is enabled with explicit consent.
2. Prefer tunnel/Tailscale/WireGuard on untrusted networks; plain LAN HTTP is
   unencrypted at the transport layer.
3. Revoke test/lost devices immediately (`ocx remote devices revoke <id>`); use
   `ocx remote config --set pairing=off` to stop enrollment.
4. Never commit `keystore/`, `keystore.properties`, `server-key.pem`,
   `runtime.json`, QR codes or device private material. Back up the release
   keystore; losing it prevents in-place updates.
5. Treat `approvals`, `commands`, `filesystem=host` as high-trust grants
   (`docs/remote/SENSITIVE_SCOPES.md`).
6. Re-run remote contract tests and physical/device smoke when the pinned engine
   minor changes.
7. Keep remote terminal, file writes and Git mutations out of the mobile surface
   until their security model and tests exist.

## 5. Install

```bash
adb install -r artifacts/ocx-remote-1.0.0.apk
# or device file manager / any distribution channel chosen by the owner
```

Host:

```bash
ocx service start
ocx remote start
ocx remote pair          # or --remote for cross-network tunnel
ocx remote doctor
```

## 6. Versioning

- OCX `1.0.0`, engine `2.4.3` (`4e517ca4987fd57daffef1b47dd16c31c165b114`).
- Android `versionCode 4`, `versionName 1.0.0` (`dev.ocx.remote`).
- Protocol version `1` (`docs/remote/protocol-v1.json`).
- Any breaking `/v1` change increments the protocol version and updates
  `docs/remote/API_COMPATIBILITY.md`; engine compatibility is enforced at
  startup.
