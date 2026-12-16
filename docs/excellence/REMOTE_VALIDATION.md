# Remote and Android Validation

Status: **PASSED for OCX Remote 1.0.0** (production supported scope)  
Date: 2026-12-16; source tree: OCX `1.0.0` / engine `2.4.3`
(`4e517ca4987fd57daffef1b47dd16c31c165b114`)

## Evidence summary

| Area | Result | Basis |
| --- | --- | --- |
| Physical Android device | **Pass** | Owner field validation on a real Android device, 2026-12-16 (`docs/remote/PHYSICAL_VALIDATION.md`) |
| Cellular cross-network connectivity | **Pass** | Owner tested cellular/mobile data across different networks and reported working |
| Real voice input | **Pass** | Owner tested real voice dictation on device and reported working well |
| Android unit tests | **Pass** | 10 classes / 36 tests (`:app:testDebugUnitTest`), including protocol/URL policy, pairing proof/API, parsing robustness, notification contract, stop UI, busy state, interrupt, screenshots |
| Release APK | **Pass** | `artifacts/ocx-remote-1.0.0.apk`, v2-signed, SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`, signer cert SHA-256 `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46` |
| Companion protocol/auth tests | **Pass** | 25 pass / 0 fail (`remote-auth.test.ts`, `remote-contract.test.ts`) |
| Security review | **Pass (internal independent review)** | Companion + Android isolated-reviewer findings fixed (`REMOTE_SECURITY_AUDIT.md`); not a third-party external audit |
| Emulator substitute | **Pass (historical)** | `docs/testing/android-emulator-validation.md` |
| Compatibility/upgrades/de-registration | **Documented** | `docs/remote/COMPATIBILITY_AND_UPGRADES.md` |
| Connectivity/recovery | **Documented** | `docs/remote/CONNECTIVITY_TESTING.md` |

## Implemented and verified locally

- ECDSA P-256 server identity; fingerprint/public-key pinning; pairing proof
  verification; single-use 60-bit code; per-code attempt limits; per-pairing
  poll budgets; terminal poll result delivered once; pending state dropped on
  restart with clear `pairing_expired`; pairing disabled blocks redemption/
  approval and invalidates offers/pending on reload.
- Signed requests: strict canonicalization; ±120s clock window; nonce replay
  cache; pre-start timestamp guard across restarts; pre-auth envelope/header/
  device checks before body reads; per-device signed budgets; malformed-envelope
  address flood budget; 2 MiB body / 64 KiB pairing body caps.
- Authorization: scopes intersect current policy; route + method capability
  matrix; default scopes exclude approvals/commands/delete/terminal; sensitive
  scope warnings/consent and doctor/device indicators; `approvals`/`commands`/
  `filesystem=host` risk assessment.
- SSE: project/session filtering, approval-scope re-check at dispatch, slot
  reservation before awaits (cap 4/device), expiry timer, immediate closure on
  revoke/stop, stream closure on config reload; reconnect/backoff and REST
  reload on Android.
- File paths: relative-only project paths with root realpath containment;
  sensitive-name filter on both relative and canonical realpath target; 2 MiB
  preview cap pre-checked and bounded during upstream read; host mode protected
  credential-state/root denylist (`service*.json`, `runtime.json`,
  `server-key.pem`, `devices.json`, OCX/remote/upstream state+config dirs).
- Android: strict numeric IPv4 cleartext policy; pinned server proof; Keystore
  P-256 non-exportable keys; encrypted storage (drafts fail closed when
  encryption unavailable, Settings warning); validated deep-link identifier
  extras; cross-session event isolation; connection-switch generation guard;
  exact-connection notification actions; two-step Always/once confirmations;
  generic notification text; pairing cancellation; cold-start deep-link wait
  and offline chat resume; malformed JSON/SSE parser hardening.
- Operations: live unresponsive companion refuses offline device edits; stop
  signals PID only after admin-token verification; config reload errors fail
  loudly; `ocx remote doctor` reports bind/tunnel/pairing/device and sensitive
  scope/host-mode posture.

## Not claimed / boundary notes

- No third-party external security/accessibility/license audit; the independent
  internal reviewer pass is recorded in `REMOTE_SECURITY_AUDIT.md`.
- No formal multilingual WER/CER corpus score and no Play distribution/Play App
  Signing decision; formal fuzzing and multi-day tunnel soak are future work.
- Plain LAN HTTP transport is unencrypted and responses are unsigned; use
  Tailscale/WireGuard or the TLS tunnel on untrusted networks.
- Notifications are local-only and stop when Android kills the process; see
  `docs/remote/NOTIFICATIONS.md`.
