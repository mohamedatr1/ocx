# OCX Remote security model

Scope: OCX Remote companion, `/v1` protocol and the Android client in this
repository.

Review status (2026-12-16): an isolated-reviewer security pass covered the
companion/protocol (permission boundaries, pairing, file paths, companion
interface) and the Android client (URL policy, pairing proof, storage,
approval/notification surfaces, deep links, parser robustness). Findings,
fixes and regression tests are recorded in `REMOTE_SECURITY_AUDIT.md`; this is
an independent internal review, not a third-party human audit. Owner physical
Android, cross-network cellular and real-voice validation is recorded in
[PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md).

## Assets

- The engine server password and any provider credentials held by it.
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
companion ── Basic auth ──> loopback engine server
OpenTunnel relay ── blind TLS bytes ──> companion public listener
```

The companion is the security boundary. It is the only component with the
engine password. Android never receives that password, an upstream session
cookie, or a long-lived bearer token.

## Threats and implemented defenses

| Threat | Defense in this implementation | Residual risk |
| --- | --- | --- |
| Stolen Android phone | Device key is non-exportable in Android Keystore; device can be revoked server-side; credentials expire | No biometric/device-lock gate yet; an unlocked phone can use the app |
| Malicious local network | Tunnel uses CA-validated TLS; private mode is restricted to loopback, private LAN/Tailscale, or `.local`; every request is signed over method/path/timestamp/nonce/body | Private-mode LAN HTTP is not encrypted; use Tailscale, the tunnel, or a trusted network; no app-level response signing |
| Compromised Wi-Fi | Same as above; no fallback to unauthenticated endpoints; Android accepts only loopback/private ranges or HTTPS | Plain HTTP on a hostile LAN can be observed; pairing identity is still pinned |
| Intercepted pairing code | 60-bit single-use code, five-minute TTL, rate limit, explicit desktop approval, device public key bound before approval | Shoulder-surfing the screen before approval is possible |
| Replayed pairing request | Code marked used before pending creation; poll token required; server does not issue credentials to a second request | Pending request remains visible until approval/expiry |
| Stolen session token | No bearer session token exists on Android; signed request expires outside ±120s and nonces are rejected | The device private key can sign while the phone is compromised |
| Malicious remote client | Every route is scoped and authenticated; admin listener is loopback-only and bearer-protected; unknown routes 404 | An authorized device with `terminal`/file write would be powerful; those are not exposed |
| Unauthorized project access | Project/session resolved from host; project allowlist; session must belong to project; project file paths confined to project roots; sensitive-name filter checks both requested relative path and canonical `realpath` target; project preview is stat-checked and read with a bounded 2 MiB raw stream | Empty allowlist exposes every project visible to local engine; Windows path alias edge cases still rely on canonical realpath checks |
| Host-wide filesystem exposure | Disabled by default (`filesystem=project`); enabling `filesystem=host` requires explicit `--yes`/interactive consent; requires `files` scope; absolute paths are realpath-contained to enumerated roots; protected host credential/state directories (`paths.state`, `paths.config`, remote state, upstream state) and `service*.json`/`runtime.json`/`server-key.pem`/`devices.json` basenames are denied in listing/read/folder-create; no file content writes or deletes | A paired device with files scope can still read other host-user files outside the denylist and create folders on mounted disks; treat host mode as fully trusted. See [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md) |
| Unauthorized shell execution | Command discovery/execution requires the explicit, non-default `commands` scope and both `command.execute` and `shell.exec` capabilities (plus `chat` in the handler); default policy does not grant it; enabling it requires `--yes`/interactive confirmation; pairing prompt/`devices`/`doctor` warn; a device must be re-paired after policy changes. Command templates can still shell-interpolate; treat the grant as high trust. `approvals` is not granted by default. | High-trust grant; per-command approval is not implemented. Risk assessment: [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md) |
| Unauthorized file deletion | `files` grants read/write only. A `DELETE` file path requires the separate, non-default `delete` scope (`fs.delete`); no remote deletion route is exposed in this build. | File write is still powerful; host policy and device grant must both allow it |
| Path traversal | Project inputs are relative-only with `..` rejection and realpath containment. Host mode accepts absolute paths only after realpath containment to enumerated roots; folder names reject separators and traversal. | Host mode is intentionally broad when enabled; symlink and mount changes require retesting. |
| Authentication brute force | 60-bit single-use pairing codes; per-code attempt limit 5/min; pairing-body gate 1200/min/address with 64 KiB body cap; 256-bit poll token; pairing poll keyed per pairing ID 120/min; signed request budget 1200/min/device checked before body read; malformed/unauthorized envelope flood 1200/min/address; request body 2 MiB; SSE slots reserved before awaits | Limiters/nonce cache are in-memory and reset on restart; OpenTunnel hides client IPs so pre-body address gates are shared on loopback; pairing disabled invalidates offers/pending and blocks public/admin approval |
| WebSocket hijacking | No public WebSocket endpoint in this release; SSE is authenticated GET only | Future terminal proxy must preserve signed handshakes |
| DNS manipulation | Tunnel HTTPS validates system CAs and hostname; private mode uses literal private IPs or a `.local` name; QR pins the server public key | A compromised DNS/CA can affect tunnel TLS or `.local` resolution; server key proof mitigates pairing impersonation |
| Certificate validation bypass | No trust-all manager, no `NODE_TLS_REJECT_UNAUTHORIZED=0`; Android uses system trust | Private mode intentionally does not use TLS |
| Server impersonation | QR carries server ECDSA P-256 public key and fingerprint; pairing response includes a signature over code/device ID/device key/timestamp; Android verifies | Manual pairing without a QR is trust-on-first-use |
| Tunnel provider compromise | Blind TLS relay; no plaintext or private key at the relay; only companion port exposed; valid signed devices are budgeted per device rather than a shared address bucket | Metadata, availability, provider compromise; OpenTunnel does not forward client IPs, so unauthenticated address gates are shared on companion loopback |
| Token leakage in logs | Pairing code, tokens, signature, authorization and password keys are redacted from remote logs; QR/code screens are not logged; no password in process argv | Debug environments may still capture HTTP bodies if instrumented |
| Malicious QR | Strict `ocx://pair?v=1` scheme; address validation; fingerprint/public-key consistency; code format and expiry; unknown fields ignored | QR can point to an attacker's server; proof verification fails unless the attacker's key matches the QR, so a malicious QR is only a phishing attempt |
| Compromised update | APK/AAB signing and host release signature are separate; no auto-update of the APK | Project-local release key has no external identity audit |
| Session fixation | No cookie/session ID is accepted from Android; every request is signed; upstream session ID is validated per project | Upstream sessions are long-lived by design |
| Cross-project leakage | Event filtering by project location and session set; REST project/session association; project allowlist; config reload closes active SSE streams; per-stream expiry timer closes at device `expiresAt`; Android filters cross-session permission/form events so consent is never misattributed and binds approval notifications to the originating connection/session | In-memory session set may miss an event until reconnection; Android reloads REST; plain-LAN responses remain unauthenticated |
| Notification leakage | Generic approval/decision text (no session title, action/resource, source code or file content); private visibility; non-exported action receiver; immutable PendingIntents; exact connection-ID validation; two-step Always confirmation; clear on app start/reply/permission.replied; validated notification/deep-link identifier shapes; no FCM | System notification existence reveals that a session needs attention; local delivery stops when Android kills the app process (documented in [NOTIFICATIONS.md](NOTIFICATIONS.md)) |
| Admin API exposure | Separate loopback-only Bun server; 256-bit bearer token in a 0600 runtime file; tunnel target is the public port only | Local malware with the same user account can read the token |
| Emergency shutdown | `ocx remote stop` closes both listeners/active streams, expires pending pairings and disables remote mode; it signals a PID only after admin-token verification (stale runtime/PID reuse is not killed); local engine remains untouched | Devices remain registered; starting again returns private mode (tunnel must be re-enabled) and existing devices may reconnect |
| Device revocation | Server-side public-key removal, immediate; audit event; live revoke closes active streams; offline device edits are refused when a live-companion PID is unresponsive; `revoke --yes` required non-interactively | No remote push to erase the Android local key; app deletes only on local removal |
| Pairing flood / disable | Single-use offers; per-code attempt limit 5/min; pairing body gate 1200/min/address with 64 KiB cap; per-pairing poll 120/min; max pending 16; `pairing=off` blocks redemption/approval and invalidates offers/pending on reload; terminal poll result consumed once | Address gate is shared across tunnel clients behind loopback; memory-only pending state resets on restart (phone gets `pairing_expired`) |
| Malformed requests | Body size cap 2 MiB (64 KiB pairing); JSON object validation; route-specific field checks; typed server code; project/host file preview cap 2 MiB enforced before/bounded during read; SSE slot reserved before awaits; nonce/timestamp envelope checked before body read | No formal protocol fuzzing yet |
| Engine API change | Exact minor compatibility gate, health probe, capability boundaries | Patch/minor upstream changes can still alter event payloads |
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
- Envelope check: timestamps outside ±120 seconds are rejected; nonce and
  signature shapes are validated before body reads; requests whose signed
  timestamp predates the current companion start instant are rejected as
  `before-start`, preventing replay of captured pre-restart requests while the
  in-memory nonce cache is empty.
- Nonce cache retains nonces for 240 seconds.
- Pairing poll token: 256-bit, hashed server-side, valid for status polls while
  pending; terminal status (approved/rejected/expired) is delivered once and the
  pending row/token is then consumed.
- Randomness: `node:crypto.randomBytes` for codes, tokens, routes and device
  IDs; Android Keystore for key generation.

No custom cipher, key exchange or tunnel protocol is implemented. The tunnel
is the maintained OpenTunnel client; private transport is WireGuard/Tailscale.

## What is not claimed

- No end-to-end encryption claim beyond TLS terminated in the companion or the
  encrypted private route. The companion sees plaintext by design.
- No hardware attestation, Play Integrity, biometric gate or secure display.
- An independent internal reviewer pass is recorded in
  `REMOTE_SECURITY_AUDIT.md`, but there is no third-party external audit of the
  cryptography, authorization boundary, OpenTunnel operator, project-local
  release key, or every transitive dependency.
- No protection against a compromised host, a compromised engine server, or
  a malicious agent tool that the user approves.
- No public terminal, file-content-write, Git-mutation or attachment surface.
- Host-wide file visibility is not a confidentiality boundary when
  `filesystem=host` is enabled; it is an explicit operator decision.
- No formal proof of absence of defects. Tests and fuzzing are not exhaustive.

## Verification hooks

- `bun test --cwd upstream/packages/cli test/remote-auth.test.ts test/remote-contract.test.ts`
  (protocol/auth/rate-limit/restart/host-path/pairing-disable unit tests)
- `OCX_REMOTE_INTEGRATION=1 bun test --cwd upstream/packages/cli test/remote-integration.test.ts`
  (live pinned-engine integration when available)
- `ocx remote doctor` (configuration, sensitive-scope and host-filesystem
  warnings, exposure diagnostics)
- `bun run check` (overlay/repository integrity)
- Android unit tests: `ProtocolTest`, `PairingProofTest`, `PairingApiTest`,
  `ParseToolApprovalTest`, `NotificationContractTest`, `ParsingRobustnessTest`,
  `ChatStopUiTest`, `ModelsBusyTest`, `RemoteApiInterruptTest`, screenshot tests.
- Owner physical Android/cellular/voice field validation:
  [PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md).
- Review findings and manual scenarios: `REMOTE_SECURITY_AUDIT.md`,
  `REMOTE_TEST_REPORT.md`.

## Deployment requirements

1. Keep the companion on loopback unless a private route is intentionally
   configured.
2. Prefer tunnel mode for cross-network access until private-route operation
   is validated on the target tailnet.
3. Revoke lost devices immediately on the host; do not rely on deleting the
   local app.
4. Rotate the engine service password to invalidate upstream sessions if
   the host identity is suspected compromised; this also invalidates the
   companion's upstream client.
5. Run `ocx remote stop` (or `ocx remote config --set pairing=off` to stop new
   pairings while keeping existing devices) when remote access is not needed.
   If `stop` reports an unverified process, no signal was sent; confirm the
   process manually before assuming access is closed.
6. Treat `approvals`, `commands`, and `filesystem=host` as explicit high-trust
   grants; review [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).
6. Protect the host account, OS keychain and OCX state directory; the admin
   token and server key live there.
