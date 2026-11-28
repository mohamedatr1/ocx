# OCX Remote security model

Scope: OCX Remote companion, `/v1` protocol and the Android client in this
repository. This is a design and implementation assessment, not an independent
audit. The external audit gate remains open.

## Assets

- The OpenCode server password and any provider credentials held by it.
- Source code, file contents, Git data, terminal/shell execution and session
  transcripts on the host.
- Device private keys on Android and public device identities on the host.
- Pairing codes, admin token, access policy and audit records.
- The confidentiality and integrity of prompts, tool calls, approvals and
  output.

## Trust boundaries

```text
Owner ── terminal ──> companion admin API (loopback, bearer token)
Owner ── QR ────────> Android
Android ── signed requests ──> public companion API
companion ── Basic auth ──> loopback OpenCode server
OpenTunnel relay ── blind TLS bytes ──> companion public listener
```

The companion is the security boundary. It is the only component with the
OpenCode password. Android never receives that password, an upstream session
cookie, or a long-lived bearer token.

## Threats and implemented defenses

| Threat | Defense in this implementation | Residual risk |
| --- | --- | --- |
| Stolen Android phone | Device key is non-exportable in Android Keystore; device can be revoked server-side; credentials expire | No biometric/device-lock gate yet; an unlocked phone can use the app |
| Malicious local network | Tunnel uses CA-validated TLS; private mode is restricted to loopback or authenticated WireGuard/Tailscale CGNAT; request signing covers method/path/timestamp/nonce/body | Private mode is cleartext HTTP inside the encrypted private route; no app-level response signing |
| Compromised Wi-Fi | Same as above; no fallback to unauthenticated endpoints; Android rejects arbitrary LAN HTTP | A malicious Tailscale node with host access could observe the host loopback |
| Intercepted pairing code | 60-bit single-use code, five-minute TTL, rate limit, explicit desktop approval, device public key bound before approval | Shoulder-surfing the screen before approval is possible |
| Replayed pairing request | Code marked used before pending creation; poll token required; server does not issue credentials to a second request | Pending request remains visible until approval/expiry |
| Stolen session token | No bearer session token exists on Android; signed request expires outside ±120s and nonces are rejected | The device private key can sign while the phone is compromised |
| Malicious remote client | Every route is scoped and authenticated; admin listener is loopback-only and bearer-protected; unknown routes 404 | An authorized device with `terminal`/file write would be powerful; those are not exposed |
| Unauthorized project access | Project and session resolved from host; project allowlist; session must belong to project; project file paths confined to project roots | Empty allowlist exposes every project visible to local OpenCode |
| Host-wide filesystem exposure | Disabled by default (`filesystem=project`); enabling `filesystem=host` requires explicit `--yes` consent; request requires files scope; absolute paths are realpath-contained to enumerated roots; no file content writes | A paired device with files scope can read all files the host user can read and create folders on every mounted disk; treat such a device as fully trusted |
| Unauthorized shell execution | Command discovery/execution requires the explicit, non-default `commands` scope and both `command.execute` and `shell.exec` capabilities; the default device policy does not grant it and a device must be re-paired after the host policy changes. Command templates can still shell-interpolate; treat the grant as high trust. `approvals` is not granted by default. | High-trust grant; per-command approval is not implemented |
| Unauthorized file deletion | `files` grants read/write only. A `DELETE` file path requires the separate, non-default `delete` scope (`fs.delete`); no remote deletion route is exposed in this build. | File write is still powerful; host policy and device grant must both allow it |
| Path traversal | Project inputs are relative-only with `..` rejection and realpath containment. Host mode accepts absolute paths only after realpath containment to enumerated roots; folder names reject separators and traversal. | Host mode is intentionally broad when enabled; symlink and mount changes require retesting. |
| Authentication brute force | 60-bit pairing codes, per-IP pair limit 5/min, poll token 256-bit, per-device request limit | Rate limiter is in-memory and resets on restart |
| WebSocket hijacking | No public WebSocket endpoint in this release; SSE is authenticated GET only | Future terminal proxy must preserve signed handshakes |
| DNS manipulation | Tunnel HTTPS validates system CAs and hostname; private mode uses a literal CGNAT IP; QR pins the server public key | A compromised DNS/CA can affect tunnel TLS; server key proof mitigates pairing impersonation |
| Certificate validation bypass | No trust-all manager, no `NODE_TLS_REJECT_UNAUTHORIZED=0`; Android uses system trust | Private mode intentionally does not use TLS |
| Server impersonation | QR carries server ECDSA P-256 public key and fingerprint; pairing response includes a signature over code/device ID/device key/timestamp; Android verifies | Manual pairing without a QR is trust-on-first-use |
| Tunnel provider compromise | Relay is blind to plaintext and private key; only the companion route is exposed; no OpenCode port is exposed | Metadata, availability and provider compromise remain risks |
| Token leakage in logs | Pairing code, tokens, signature, authorization and password keys are redacted from remote logs; QR/code screens are not logged; no password in process argv | Debug environments may still capture HTTP bodies if instrumented |
| Malicious QR | Strict `ocx://pair?v=1` scheme; address validation; fingerprint/public-key consistency; code format and expiry; unknown fields ignored | QR can point to an attacker's server; proof verification fails unless the attacker's key matches the QR, so a malicious QR is only a phishing attempt |
| Compromised update | APK/AAB signing and host release signature are separate; no auto-update of the APK | Project-local release key has no external identity audit |
| Session fixation | No cookie/session ID is accepted from Android; every request is signed; upstream session ID is validated per project | Upstream sessions are long-lived by design |
| Cross-project leakage | Event filtering by project location and session set; REST project/session association; project allowlist | In-memory session set may miss an event until reconnection; Android reloads REST |
| Notification leakage | Generic notification text; no source code; private visibility; no FCM | Notification title may still reveal that a session needs attention |
| Admin API exposure | Separate loopback-only Bun server; 256-bit bearer token in a 0600 runtime file; tunnel target is the public port only | Local malware with the same user account can read the token |
| Emergency shutdown | `ocx remote stop` closes both listeners, expires pending pairings and disables remote mode; local OpenCode remains untouched | Devices remain registered and can reconnect after an explicit start |
| Device revocation | Server-side public-key removal, immediate; audit event; `revoke --yes` required non-interactively | No remote push to erase the Android local key; app deletes only on local removal |
| Pairing flood | Per-IP limits, single-use offers, max pending in memory, five-minute TTL | Memory-only state resets on restart |
| Malformed requests | Body size cap 2 MiB; JSON object validation; route-specific field checks; typed server code; file size cap 2 MiB | No formal protocol fuzzing yet |
| OpenCode API change | Exact minor compatibility gate, health probe, capability boundaries | Patch/minor upstream changes can still alter event payloads |
| Supply chain | Pinned dependencies; CI dependency inventory; OpenTunnel is maintained upstream | No independent full-dependency audit |

## Cryptographic details

- Server identity: ECDSA P-256, private key in
  `~/.local/state/ocx/remote/server-key.pem` with 0600 permissions; public
  SPKI DER base64 is displayed in the QR.
- Pairing proof: `SHA256withECDSA` over
  `OCX-PAIR1\n<code>\n<deviceID>\n<devicePublicKey>\n<timestamp>`.
- Device identity: Android Keystore EC P-256, non-exportable, sign-only.
- Request signature: `SHA256withECDSA` over
  `OCX1\n<METHOD>\n<path?query>\n<timestamp>\n<nonce>\n<sha256(body)>`.
- Nonce cache retains nonces for 240 seconds; timestamps outside ±120 seconds
  are rejected.
- Randomness: `node:crypto.randomBytes` for codes, tokens, routes and device
  IDs; Android Keystore for key generation.

No custom cipher, key exchange or tunnel protocol is implemented. The tunnel
is the maintained OpenTunnel client; private transport is WireGuard/Tailscale.

## What is not claimed

- No end-to-end encryption claim beyond TLS terminated in the companion or the
  encrypted private route. The companion sees plaintext by design.
- No hardware attestation, Play Integrity, biometric gate or secure display.
- No independent audit of the OpenTunnel operator, the project-local release
  key, or every transitive dependency.
- No protection against a compromised host, a compromised OpenCode server, or
  a malicious agent tool that the user approves.
- No public terminal, file-content-write, Git-mutation or attachment surface.
- Host-wide file visibility is not a confidentiality boundary when
  `filesystem=host` is enabled; it is an explicit operator decision.
- No formal proof of absence of defects. Tests and fuzzing are not exhaustive.

## Verification hooks

- `bun test overlay/packages/cli/test/remote*.test.ts` (protocol/auth unit tests)
- `ocx remote doctor` (configuration and exposure diagnostics)
- `bun run check` (overlay/repository integrity)
- Android unit tests for URL/QR validation, signing canonicalization and diff
  parsing.
- Manual security scenarios are recorded in `REMOTE_TEST_REPORT.md`.

## Deployment requirements

1. Keep the companion on loopback unless a private route is intentionally
   configured.
2. Prefer tunnel mode for cross-network access until private-route operation
   is validated on the target tailnet.
3. Revoke lost devices immediately on the host; do not rely on deleting the
   local app.
4. Rotate the OpenCode service password to invalidate upstream sessions if
   the host identity is suspected compromised; this also invalidates the
   companion's upstream client.
5. Run `ocx remote stop` or `ocx remote config` with remote disabled when
   remote access is not needed.
6. Protect the host account, OS keychain and OCX state directory; the admin
   token and server key live there.
