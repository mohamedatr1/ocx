# OCX Remote test report

Date: 2026-12-16 (release 1.0.0; earlier 2026-11-27 evidence retained below)  
Host: Windows 11 x64, JDK 21.0.7 for Android build (source/target 17), Gradle 8.9, Android SDK 35  
Backend: Bun 1.4.5, pinned engine 2.4.3 (`4e517ca4987fd57daffef1b47dd16c31c165b114`)

## 1. Summary

| Area | Result |
| --- | --- |
| Remote auth/contract unit tests | 25 pass, 0 fail, 129 assertions (companion hardening, pairing disable, poll token, restart replay guard, host-path denylist) |
| Live integration against real pinned engine | gated by `OCX_REMOTE_INTEGRATION=1`; expectation drift fixed (default scopes cannot read `/commands`) |
| Remote protocol contract | part of 25 pass above |
| Manual private-mode pairing/control | pass |
| External-network tunnel control via HTTP proxy | pass |
| Revocation over external route | 401 |
| Android unit tests | 10 test classes / 36 tests pass (ProtocolTest, PairingProofTest, PairingApiTest, ParseToolApprovalTest, NotificationContractTest, ParsingRobustnessTest, ChatStopUiTest, ModelsBusyTest, RemoteApiInterruptTest, ScreenshotTest) |
| Android Compose screenshot tests | 7 pass |
| Release APK build | `:app:testDebugUnitTest :app:assembleRelease` BUILD SUCCESSFUL; APK v2-verified |
| Signed release APK | `artifacts/ocx-remote-1.0.0.apk` (36,693,551 bytes), SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`, signer cert SHA-256 `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46` |
| Owner physical Android device, cellular and real voice | **passed (owner validation 2026-12-16)** — see `docs/remote/PHYSICAL_VALIDATION.md` |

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

## 7. Not covered / retained boundaries

- Formal fuzzing of `/v1` parsing and SSE framing; multi-day tunnel soak and
  provider outage duration measurements.
- Third-party external security/accessibility/license audit (an independent
  internal reviewer pass is recorded in `REMOTE_SECURITY_AUDIT.md`).
- Formal multilingual WER/CER corpus scoring; Play distribution / Play App
  Signing decisions.
- Real Android camera/Keystore/notifications/cellular/voice: **owner field
  validation passed 2026-12-16** (`docs/remote/PHYSICAL_VALIDATION.md`);
  process-death/notification guarantees and recovery procedures are documented
  in `docs/remote/NOTIFICATIONS.md` and
  `docs/remote/CONNECTIVITY_TESTING.md`.
