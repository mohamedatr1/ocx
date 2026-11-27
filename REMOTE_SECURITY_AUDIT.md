# OCX Remote security audit

Date: 2026-11-27  
Scope: `overlay/packages/cli/src/remote/`, `/v1` protocol, `remote/android/`,
and the documented deployment. This is a maintainer security review, not an
independent external audit.

## 1. Verdict

No critical authentication or authorization bypass was found in the reviewed
implementation after fixes. The design avoids the most dangerous shortcut
(handing a server-wide OpenCode token to a phone) and avoids exposing the
OpenCode port.

Residual risks are real and listed below. The release remains an RC until an
independent audit, physical-device validation and genuinely different-network
phone testing are complete.

## 2. Findings and fixes during this implementation

| ID | Finding | Severity | Resolution |
| --- | --- | --- | --- |
| R-01 | `remote status --json` included the admin bearer token in a nested runtime object | High | Removed; status returns only non-secret connection metadata |
| R-02 | Pairing lookup tested only the first live offer, so a valid second code could fail | Medium | Lookup now matches the submitted code hash against all live unused offers using timing-safe comparison |
| R-03 | Revoking a device left an already-open SSE stream alive until reconnect | High | Active streams are registered per device; revoke closes them immediately, and stop closes all streams |
| R-04 | Tunnel connections all appear from loopback, so IP rate limiting was host-wide | Medium | Signed routes now rate-limit per device ID; a higher per-IP flood limit remains for unauthenticated traffic |
| R-05 | Initial Project projection assumed every upstream project had a canonical path | Low | Defensive projection avoids a 500 on an incomplete upstream record |
| R-06 | Android request signing initially duplicated canonical construction | Medium | Single `RequestSigning` implementation plus a contract test; the server contract is fixed in docs/tests |
| R-07 | UI showed neon green and generic card-heavy surfaces; security screens were visually indistinguishable from ordinary actions | Low | Full visual redesign to graphite/copper with explicit permission language and confirmation dialogs |

## 3. Controls verified

### Pairing

- 12-character, 60-bit code, single use, five-minute default TTL.
- Per-IP limiter: 5 pairing attempts/minute.
- Pairing request creates a pending device; no credential before owner
  approval.
- Code marked used before credentials are issued.
- Poll token is 256-bit, stored hashed server-side.
- Device public key must be ECDSA P-256.
- Server proof binds code, device ID, device public key and timestamp and is
  verified by Android using the public key from the QR.
- QR contains no password, provider key, upstream session token, admin token or
  long-lived bearer credential.

### Request authentication

- Every non-pairing route except minimal health requires a signed request.
- Canonical input: `OCX1`, method, path+query, timestamp, nonce, SHA-256(body).
- ECDSA P-256 SHA-256 signature from Android Keystore.
- Timestamp window ±120 seconds; nonce replay cache 240 seconds.
- Device lookup rejects missing, expired and revoked records.
- No HTTP cookie authentication is accepted from Android.

### Authorization

- Route-to-scope checks for projects, sessions, chat, files, diff, approvals and
  models.
- Session must belong to the requested upstream project.
- Project must be in the configured allowlist when one is set.
- File paths are relative-only, reject NUL and `..`, resolve inside project
  roots and are checked after realpath resolution.
- Permission decisions are limited to `once`, `always` with explicit
  `confirm: true`, and `reject`.
- Terminal, file writes, Git mutations, worktree creation and attachment
  payloads are not exposed.

### Admin surface

- Separate Bun listener bound to `127.0.0.1`; not the tunnel target.
- 256-bit bearer token in a 0600 runtime file.
- Admin token is not shown by status output.
- Shutdown and revocation require the admin token.
- Device revocation closes live streams.

### Emergency behavior

- Public and admin listeners close; pending codes expire; tunnel disabled.
- Local OpenCode service remains running.
- Existing device records survive until explicitly revoked; a later start
  re-enables access as designed.

## 4. Threat coverage

| Threat | Result |
| --- | --- |
| Stolen phone | Device key cannot be exported; server-side revoke works. No biometric lock yet. |
| Stolen token | No bearer device token exists. A stolen unlocked phone can sign; app lock is future work. |
| Intercepted code | One use, five minutes, rate limited, explicit approval, key binding. |
| Replayed request | Nonce and timestamp tested; second request 401. |
| Unsigned request | 401 in live test. |
| Revoked device | 401 immediately; SSE closed server-side. |
| Path traversal | 400 in live test; realpath confinement. |
| Cross-project session | Rejected by project/session association. |
| Malicious QR | Scheme/version/address validation; server key proof; manual fallback is TOFU and documented. |
| Public OpenCode port | Never exposed; tunnel targets companion loopback only. |
| Tunnel provider compromise | Blind TLS relay; plaintext and private key remain in companion. Provider can deny service and sees metadata. |
| Certificate bypass | No trust-all code; Android uses system CAs. No certificate pinning. |
| DNS/server impersonation | TLS hostname validation plus QR fingerprint/public-key proof. Manual fallback relies on TLS/TOFU. |
| Token leakage in logs | Remote logs redact code/token/signature/authorization/password keys. |
| Notification leak | Generic text; no source code; private visibility; no FCM. |
| Malformed input | 2 MiB body cap, JSON object requirement, route field validation, file preview cap. |
| Brute force | 60-bit code, rate limit, 256-bit poll token. In-memory limiter resets on restart. |
| Admin exposure | Loopback-only separate listener, bearer token, no tunnel route. |

## 5. Residual risks

1. **No independent audit.** No third party reviewed the cryptography,
   authorization boundary or OpenTunnel dependency.
2. **Private mode is cleartext inside Tailscale/WireGuard.** The app restricts
   HTTP to loopback/emulator/CGNAT, and the private route is encrypted by
   WireGuard. No second TLS layer exists. This is documented, not claimed as
   end-to-end application TLS.
3. **No response signing.** Tunnel responses are protected by TLS; private mode
   relies on the private route. A malicious peer with access to the Tailscale
   host could alter responses.
4. **No certificate pinning.** Android uses system CAs. A compromised CA can
   impersonate the tunnel; the QR fingerprint protects pairing identity but not
   every response.
5. **Manual pairing is TOFU.** A typed address/code is not pinned to a scanned
   fingerprint. It is documented as the fallback, not the recommended flow.
6. **No app lock/biometric gate.** Anyone with an unlocked phone and the app can
   operate an active session. Device revocation and expiry limit the window.
7. **In-memory rate limits and nonces.** Restart resets them; timestamp bounds
   and device signatures still apply.
8. **Local release key.** The Android APK is signed with a project-local key,
   not a publicly audited release identity.
9. **OpenTunnel operational dependency.** A hosted relay is involved; availability,
   metadata exposure and proxy behavior are provider risks.
10. **Physical device not validated.** Camera, Keystore policy, notifications,
    battery restrictions and Android process death remain unverified on real
    hardware.
11. **Terminal not exposed.** This is a deliberate scope limit, not a security
    proof; a future terminal requires a signed per-connection ticket proxy and
    additional tests.

## 6. Evidence

- `overlay/packages/cli/test/remote-auth.test.ts` — signatures, replay, pairing
  proof, URL/domain policy, config.
- `overlay/packages/cli/test/remote-integration.test.ts` — real pinned OpenCode
  server, pairing, signed project/session access, traversal rejection, replay,
  revocation.
- Manual external-route test through an HTTP proxy: pairing, signed project and
  session reads, revocation 401. Details in `REMOTE_NETWORK_VALIDATION.md`.
- Android `ProtocolTest` — QR validation, URL policy, canonical request,
  message parsing.
- Android screenshot render — onboarding, home, chat.

## 7. Audit conclusion

The implementation is suitable for controlled RC testing by the owner. It is
not yet suitable for unsupervised deployment to third parties. Revoke devices
when not in use, prefer tunnel mode across untrusted networks, keep the host
account and state directory protected, and treat the external audit and
physical-device validation as mandatory before a 1.0 claim.
