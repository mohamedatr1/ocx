# OCX Remote release readiness

Date: 2026-11-27  
Candidate: OCX Remote `1.0.0-rc.1` for OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## 1. Verdict

**Release candidate, not a production release.** The implementation is
functional and tested against the real pinned server, but the physical-device
UX test, mobile-data cross-network test, independent security audit and Play
distribution decisions remain open.

Do not publish the APK/AAB externally without owner authorization.

## 2. Artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Debug APK | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1-debug.apk` | built, signed with debug key |
| Release APK | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.apk` | built and signed |
| Release AAB | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.aab` | built and signed |
| SHA-256 sums | `artifacts/remote-1.0.0-rc.1/SHA256SUMS` | generated |
| Host companion | `artifacts/ocx-windows-x64/bin/ocx.exe` and stable `~/.local/bin/ocx-remote.exe` | built and exercised (`remote start`, `remote doctor`, host filesystem integration); login autostart entry installed |
| Screenshots | `docs/remote/screenshots/` | Robolectric renders (`7`) |
| Signing key | `remote/android/keystore/ocx-remote-release.jks` | local, gitignored |
| Signing properties | `remote/android/keystore.properties` | local, gitignored |

The release key and passwords are project-local, not a publicly audited
publisher identity. Back them up; losing them prevents updates to an installed
release.

## 2a. Android artifact identities

| Artifact | Size | SHA-256 |
| --- | ---: | --- |
| release APK | 36,626,183 | `d4410655bcc750b1d8d2cb22c7c6ca54bc6ccd42efd5229b3ae84898b28fec7c` |
| release AAB | 24,312,780 | `2008873a1039e9d296f3d02930df12cac5380179f2f77069fb3d2339082b49d2` |
| debug APK | 43,982,344 | `b447a753abc0a16f359ec8662143ebc26468a8b1195123e3cba13b3da149c93b` |

APK signature verified with `apksigner verify --print-certs`; signer certificate
SHA-256: `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`.
AAB `jarsigner -verify` reports `jar verified` (AAB JarInputStream warnings are
normal for the bundle format). The signing key is project-local and gitignored;
it is not a public publisher identity.

## 2b. Host binary

The Windows x64 host artifact was built with the normal six-stage OCX build
pipeline after applying the 15-patch overlay series:

```text
artifacts/ocx-windows-x64/bin/ocx.exe
OCX 1.0.0-rc.1 / OpenCode 2.4.1
```

Exercised:

```text
ocx version --json
ocx remote --help
ocx remote status --json
ocx remote start --host 127.0.0.1 --json
ocx remote doctor
```

The final Windows x64 binary reports embedded build `e7cf7f30d3`. It is copied
to `~/.local/bin/ocx-remote.exe`, and a per-user login startup entry
(`OCX Remote.cmd`) runs `ocx-remote remote start`. The built artifact remains
at `artifacts/ocx-windows-x64/bin/ocx.exe`. Existing `ocx.exe` service
processes may keep the old file mapped until the next host restart.

## 3. Gates

| Gate | Status |
| --- | --- |
| Pinned upstream compatibility (`2.4.x`, tested `2.4.1`) | pass |
| Real backend auth/replay/revocation tests | pass |
| Pairing code TTL/single-use/reuse rejection | pass |
| Unsigned/replayed/cross-project/traversal rejection | pass |
| Signed control over external tunnel path | pass |
| Emulator pairing/recovery/revocation/re-pair | pass (see docs/testing/android-emulator-validation.md) |
| Phone on mobile data | **not tested** |
| Tailscale private route on another device | **not tested** |
| Android physical camera/Keystore/notifications | **not tested** |
| Android background/process death/network handoff | **not tested** |
| Android UI screenshot review | onboarding/home/chat/empty/palette/question/model picker/agent picker rendered |
| Host filesystem mode | enabled on this host; product default remains project-only |
| Light theme | intentionally fixed to dark |
| Landscape/tablet screenshots | not captured |
| Independent security audit | **open** |
| Play App Signing / store listing | not started |
| External publication authorization | not granted |

## 4. Security/release conditions

1. Keep the companion loopback-only or behind a private/tunnel route.
2. Prefer tunnel mode until private-route phone testing is complete.
3. Revoke test devices before distributing a host.
4. Do not commit the keystore, passwords, runtime admin token, QR code or
   device private material.
5. Publish host artifacts through the normal signed six-target OCX pipeline.
6. Re-run the remote contract tests if the upstream minor changes.
7. Treat the tunnel provider as an operational dependency; document its
   metadata exposure and availability risk.
8. Keep the remote terminal, file writes and Git mutations out of the mobile
   surface until their security model and tests are complete.

## 5. Install (RC testing)

```bash
adb install -r remote/android/app/build/outputs/apk/debug/app-debug.apk
# or, after release build:
adb install -r remote/android/app/build/outputs/apk/release/app-release.apk
```

Host:

```bash
ocx service start
ocx remote start
ocx remote pair
# or cross-network:
ocx remote pair --remote
```

## 6. Versioning

- Android `versionCode 1`, `versionName 1.0.0-rc.1`.
- Protocol version `1`.
- OCX/OpenCode compatibility is enforced by the companion at startup.
- Any breaking `/v1` change must increment the protocol version and update
  `docs/remote/API_COMPATIBILITY.md`.
