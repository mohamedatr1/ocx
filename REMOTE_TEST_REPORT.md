# OCX Remote test report

Date: 2026-11-27  
Host: Windows 11 x64, JDK 17, Gradle 8.9, Android SDK 35  
Backend: Bun 1.4.5, pinned OpenCode 2.4.1

## 1. Summary

| Area | Result |
| --- | --- |
| Backend unit tests | 7 pass, 0 fail |
| Live integration against real pinned OpenCode | 1 pass, 0 fail, 46 assertions |
| Remote protocol contract | 2 pass, 0 fail |
| Manual private-mode pairing/control | pass |
| External-network tunnel control via HTTP proxy | pass |
| Revocation over external route | 401 |
| Android protocol unit tests | 8 pass |
| Android Compose screenshot tests | 7 pass |
| Debug APK build | pass |
| Signed release APK/AAB | built; APK signature verified, AAB `jar verified` |
| Release APK/AAB build | see `REMOTE_RELEASE_READINESS.md` |
| Physical Android device | not available; emulator substitute validated (see docs/testing/android-emulator-validation.md) |
| Cellular phone test | not performed |

## 2. Backend tests

```text
cd upstream/packages/cli
bun test test/remote-auth.test.ts
OCX_REMOTE_INTEGRATION=1 bun test test/remote-integration.test.ts
```

`remote-auth.test.ts` covers:

- valid ECDSA P-256 request signature;
- tampered body and method rejection;
- stale timestamp rejection;
- replayed nonce rejection;
- pairing code length/alphabet/case/display normalization;
- server identity proof binding and tamper rejection;
- fail-closed defaults and invalid config rejection.

`remote-integration.test.ts` starts the companion in-process and talks to the
real OpenCode service registration and API. It verifies:

- two live offers are created and the second code is still selected correctly;
- pairing request and owner approval;
- server proof verification against the stored EC identity;
- default scopes exclude terminal;
- signed project list succeeds;
- signed session list succeeds;
- commands endpoint succeeds against the real server;
- forms endpoint succeeds for a real session;
- unsigned project list is 401;
- path traversal is 400;
- replayed nonce is 401 on the second request;
- device revocation makes the next signed request 401.

The integration test is gated by `OCX_REMOTE_INTEGRATION=1` so ordinary CI does
not depend on a developer's local OCX service. The manual and external-route
tests cover the real network path.

## 3. Manual CLI and endpoint tests

Commands exercised:

- `ocx remote --help`
- `ocx remote status`
- `ocx remote start --host 127.0.0.1`
- `ocx remote doctor`
- `ocx remote devices`
- `ocx remote devices revoke --help`
- `ocx remote pair --yes --json`
- `ocx remote stop`
- `ocx remote start` in tunnel mode

Observed security results:

| Case | Result |
| --- | --- |
| Unsigned `/v1/projects` | 401 |
| Signed `/v1/projects` | 200 |
| Replay of a signed request | 200 then 401 |
| Absolute/traversal file path | 400 |
| Pairing code reuse | 401 |
| Revoked device signed request | 401 |
| `remote status --json` admin token | absent |
| Device store permissions | 0600 |

The manual private test paired a simulated EC P-256 device, listed projects and
sessions, listed a project directory, and revoked the device. It did not run a
real prompt to avoid mutating a live session during validation.

## 4. External-network test

See `REMOTE_NETWORK_VALIDATION.md`. In brief:

- OpenTunnel route created for the companion;
- public TLS certificate validated;
- `/v1/health` fetched by an external fetch service;
- a second test paired a dedicated device through an external HTTP proxy,
  read the signed project and session lists, then revoked the device and
  received 401.

This validates the public tunnel and signed control from an external egress
path. It is not a phone-on-cellular test.

## 5. Android tests

```text
cd remote/android
gradle :app:testDebugUnitTest
```

`ProtocolTest` covers:

- QR parse and required fields;
- rejection of wrong scheme/version/missing code/public non-HTTPS addresses;
- HTTPS and CGNAT URL policy, rejection of LAN/public HTTP and credentials;
- canonical request string and body hash;
- user/assistant/tool message parsing and unknown type skipping;
- live host-wide filesystem root listing, directory listing and folder creation;
- live agent/model switching and real `/preset` command output;
- QR payload parsing and the pairing flow's manual fallback.

`ScreenshotTest` renders real Compose screens through Robolectric native
graphics. The final build also adds explicit QR parse/validation feedback,
manual-entry fallback from the scanner, and system-back handling for pairing,
the scanner, chat and file preview:

- Onboarding;
- Home with fixture state;
- Chat with fixture messages and tools;
- Empty chat with prompt templates and the slash-command palette;
- Chat with a structured host question;
- Separate searchable model picker;
- Separate searchable agent picker.

Outputs: `docs/remote/screenshots/`.

## 6. Build tests

Final artifacts:

```text
artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.apk          36,626,183 bytes
artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.aab          24,312,327 bytes
artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1-debug.apk    43,982,344 bytes
artifacts/remote-1.0.0-rc.1/SHA256SUMS
```

APK signer certificate SHA-256:
`4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`.


```text
cd remote/android
gradle :app:assembleDebug
gradle :app:bundleRelease :app:assembleRelease
```

Artifacts and hashes are also listed in `REMOTE_RELEASE_READINESS.md`.

## 7. Not covered

- Physical camera/QR scan and Android Keystore on real hardware.
- Network transition Wi-Fi ↔ cellular, phone sleep, process death, battery
  restrictions.
- Notification permission and delivery on a real device.
- Live streaming of a real model response and a real permission prompt on a
  phone.
- Cross-network from a phone on mobile data.
- Fuzzing of the `/v1` parser and SSE framing.
- Multi-day tunnel stability and relay outage recovery.
- Independent security audit and Play distribution.
