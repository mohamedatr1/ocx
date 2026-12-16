# OCX Remote security audit

Date: 2026-12-16 (release `1.0.0`)  
Scope: `overlay/packages/cli/src/remote/`, `/v1` protocol, CLI remote commands,
`remote/android/`, and the documented deployment.

## 1. Review basis and verdict

Two reviews are recorded:

1. The original implementation review (2026-11-27) found no bypass after fixes;
   its findings R-01…R-07 and residual risks are summarized below.
2. For the 1.0.0 release, an **independent internal security review** was
   performed by isolated read-only reviewer roles over (a) the companion,
   protocol, pairing, file paths, rate limits and admin interface and (b) the
   Android client, Keystore/storage, approvals/notifications and deep links.
   All findings raised in that pass were fixed with regression coverage; the
   findings and resolutions are listed in §3–§4.

This is not a third-party external audit and does not claim one. Owner field
validation of physical Android, cross-network cellular and real voice input is
recorded separately in `docs/remote/PHYSICAL_VALIDATION.md`. Verdict:
**production release within the documented supported scope** (local-first
trusted host and paired owner device; explicit approvals for consequential
actions; no OS-level sandbox claim).

## 2. Original implementation findings (2026-11-27)

| ID | Finding | Severity | Resolution |
| --- | --- | --- | --- |
| R-01 | `remote status --json` exposed the admin bearer token | High | Removed; status returns non-secret metadata only |
| R-02 | Pairing lookup only checked the first live offer | Medium | Timing-safe lookup across all live unused offers |
| R-03 | Revoked device kept an open SSE stream | High | Streams tracked per device; revoke closes them immediately |
| R-04 | Tunnel clients shared an address rate-limit bucket | Medium | Signed requests budgeted per device ID |
| R-05 | Project projection assumed every project had a canonical path | Low | Defensive projection |
| R-06 | Android signing canonicalization duplicated | Medium | Single `RequestSigning` implementation + contract test |
| R-07 | Security-relevant UI indistinguishable / generic surfaces | Low | UI hierarchy and permission confirmation pass |

## 3. Companion/protocol independent review findings (2026-12-16)

| ID | Finding | Severity | Fix | Regression evidence |
| --- | --- | --- | --- | --- |
| C-01 | Pre-auth rate limiting ran after body read/signature verification | Medium | Header/envelope/device precheck before body read; malformed/unauthorized envelope flood ceiling before body; 64 KiB pairing body cap; per-device signed budget checked pre-body | `remote-auth.test.ts` (RateLimiter, envelope/restart tests); code order in `handlePublic` |
| C-02 | Open SSE streams outlived credential expiry and policy reloads | Medium | Per-stream expiry timer at device `expiresAt`; config reload closes all streams; approval-bearing events re-check current effective approvals scope at dispatch | `proxyEvents`; documented recovery in `CONNECTIVITY_TESTING.md` |
| C-03 | `pairing=off` did not invalidate outstanding offers or block redemption/approval | Medium | `pairingEnabled` checked on public POST, `pairRequest`, and admin approve; config reload clears offers, expires pending requests and hides pending lists | `remote-auth.test.ts` pairing-disabled test |
| C-04 | Project file preview buffered whole upstream file before 2 MiB check | Medium | Pre-stat size check + bounded streamed raw read in `Upstream.raw(maxBytes)`; upstream 413 mapped to preview limit | `upstream.ts` bounded reader; route precheck |
| C-05 | Sensitive-file filter ran on relative path only; symlink alias bypass | Medium | Filter applied to both relative path and canonical realpath target | `/file` route in `server.ts` |
| C-06 | Host mode sensitive filter missed companion/engine credential state | Medium | `isSensitiveHostPath`: protected OCX/remote/upstream state+config roots and `service*.json`/`runtime.json`/`server-key.pem`/`devices.json` basenames denied in listings, previews, folder creation | `remote-auth.test.ts` host-denylist test |
| C-07 | Unresponsive live companion allowed offline device-file revocation fallback | Medium | `companionRuntimeState` + `runtimeForAdminMutation`: refuse offline rename/revoke/revoke-all while a live unresponsive PID exists; admin errors propagate | `service.ts` helpers |
| C-08 | Address-keyed pairing/poll buckets collapse tunnel clients to loopback | Low–Medium | Pairing attempts keyed per code hash (5/min), polls per pairing ID (120/min), signed requests per device (1200/min); only coarsely capped pairing body/address gate remains (documented tunnel limitation) | `remote-auth.test.ts`; `CONNECTIVITY_TESTING.md` |
| C-09 | Config reload failures were swallowed; stale policy reported as applied | Low | CLI uses `companionRuntimeState`; reload failure or alive-but-unreachable companion fails loudly with restart guidance; stop reports `unverified` | `remote.ts` handler |
| C-10 | Terminal pairing status/poll token remained reusable | Low | Terminal result delivered once, pending row/token deleted; repeated poll returns 404 `pairing_expired` | `remote-auth.test.ts` restart test |
| C-11 | SSE per-device cap could be raced by concurrent requests | Low | Slot reserved synchronously before awaits; released on failure/close | `proxyEvents` reservation logic |
| C-12 | Nonce cache memory-only; replay possible after restart within ±120s | Low | Requests whose timestamp predates companion start rejected (`before-start`); clients retry fresh; pre-restart replay test | `remote-auth.test.ts` envelope/restart tests |
| C-13 | `stopCompanion` could signal an unrelated PID after stale runtime/PID reuse | Low | Signal only after admin-token proof (shutdown success or ping); otherwise no signal and `unverified` result | `service.ts`; stop handler message |

Additional reviewed controls verified: timing-safe offer/token comparisons,
offer consumed only after validation, pending cap, signed request verification
before scope checks, capability matrix, default scopes exclude
`approvals`/`commands`/`delete`/`terminal`, host path realpath containment and
post-mkdir check, request/body/stream/SSE buffer caps, audit redaction, admin
listener loopback-only and separate from the public listener, tunnel target only
the companion port.

## 4. Android client independent review findings (2026-12-16)

| ID | Finding | Severity | Fix | Regression evidence |
| --- | --- | --- | --- | --- |
| A-01 | Cleartext allowlist bypass: non-numeric hostname labels were dropped by `mapNotNull`, so `10.0.0.1.attacker.example` matched private IPv4 | High/Medium | Strict all-numeric IPv4 parsing (`ipv4Parts`); any non-numeric/invalid label fails | `ProtocolTest.urlPolicyRejectsPublicPlainHttpAndCredentials` mixed-label cases |
| A-02 | Cross-session SSE permission/form events mutated the open chat and notified under another session | Medium | Approval/form branches isolate by actual session; approvals map keyed per project; `form.sessionId` used in API calls; no `running` mutation from another session's approval | `RemoteRepository.handleEvent`; `ParsingRobustnessTest` parser coverage |
| A-03 | Active-connection switch race could commit stale `api`/state from previous host | Medium | `connectGeneration` checked after awaits; `disconnect()/activate()/removeConnection()` bump generation; switching clears cached host state; notification actions bind exact connection ID | `RemoteRepository.connect/activate/removeConnection` |
| A-04 | Notification one-tap Always bypassed confirmation; Home once differed from chat | Medium | Two-step Always confirmation notification (`Confirm always` / `Cancel`); receiver sends `confirm=true` only on Confirm always; Home both Allow once and Always require a second confirmation tap | `NotificationContractTest`; `NotificationCenter`/`ApprovalActionReceiver`/`HomeScreen` |
| A-05 | Notification body exposed session title/action/resource details | Low | Generic approval/decision text only; details remain in app UI | `NotificationCenter` |
| A-06 | Silent plaintext fallback stored drafts; encryption warning never surfaced | Low | Draft persistence refused when encrypted prefs unavailable; drafts keyed per connection and cleared on removal; Settings shows warning; legacy fallback remains only for non-secret connection metadata with warning | `SecureStore`, `SettingsScreen`, `OcxViewModel` |
| A-07 | Exported launcher activity accepted arbitrary deep-link extras into navigation routes | Low | `chatDeepLink` validates identifier shape (alnum/underscore/hyphen, length ≤80) before routing; malformed extras ignored | `ParsingRobustnessTest.deepLinkExtrasRejectRouteInjection` |
| A-08 | Stale approvals remained in Home Needs attention when a project returned no approvals | Low | Authoritative approvals-per-project map replaces each project's set on successful fetch; resolved IDs removed on replies/events | `RemoteRepository.loadHome/handleEvent` |
| A-09 | Removed/expired connection notifications could fall back to another host; last removal left cached state | Low | Receiver requires exact recorded `connectionId`, never falls back, cancels notification when missing; removal/expiry cancels notifications, clears drafts, clears host state on last removal | `ApprovalActionReceiver`, `RemoteRepository` |
| A-10 | Malformed host JSON/SSE primitive/array accesses could crash the app | Low | Safe JSON helpers in `Models.kt`; per-entry `runCatching` around chat/approval/form/tool parsers; `handleEvent` wrapped in `runCatching` | `ParsingRobustnessTest` |
| A-11 | Cancelling pairing did not cancel coroutine/key; late approval could connect | Low | `OcxViewModel.pairingJob` cancelled on reset/back; repository `pairingGeneration` + `ensureActive()` before saving; cancellation deletes Keystore key and does not mark Failed/Connected | `OcxViewModel`, `RemoteRepository.pair` |
| A-12 | Cold-start notification deep link opened chat before API ready and never retried | Low | `OcxApp` navigates notification deep links only when `status == Online`; `openSession` creates the loading chat while offline and `connect()` resumes it after authentication | `OcxApp`, `RemoteRepository.openSession/connect` |

Verified Android controls: server identity proof recomputed from SPKI and
verified in constant time against QR/fingerprint, pairing failure deletes the
new Keystore alias, loopback pairing targets rejected, URL policy restricts
plain HTTP to loopback/emulator/private/Tailscale/`.local` hosts and HTTPS uses
system CA validation, redirects disabled, request canonicalization matches
server `signableRequest`, no bearer token/engine password stored, Keystore
EC P-256 non-exportable, encrypted storage/backup rules, no WebView, file
paths passed as encoded query parameters with server-side containment.

## 5. Broader security controls (summary)

- Pairing: 12-char 60-bit single-use code, 5-minute default TTL, rate limits,
  explicit desktop approval, ECDSA P-256 device key binding before approval,
  256-bit hashed poll token delivered once at terminal status, signed server
  proof verified by Android.
- Request auth: `OCX1` canonical string over method, path+query, timestamp,
  nonce, SHA-256 body; ±120s window; nonce cache 240s; pre-start timestamp
  guard survives restart; per-device signed budget 1200/min.
- Authorization: per-device scopes intersect current policy scopes; route +
  method capability matrix; default scopes exclude approvals/commands/delete/
  terminal; sensitive grants require explicit warnings/consent; `pairing=off`
  and config reload enforce policy changes; SSE streams close on reload/expiry/
  revoke.
- Files: project/worktree relative-only realpath-confined; sensitive filter on
  relative and canonical target; 2 MiB preview cap enforced before and during
  bounded read; host mode requires explicit consent and denies companion/engine
  credential state paths/basenames.
- Admin/ops: separate loopback admin listener with 256-bit bearer token in
  `0600` runtime file; offline device edits refused while a live companion PID
  is unresponsive; stop signals PID only after admin-token verification; audit
  log redacted for token/code/signature/password fields.
- Notifications: local-only; generic text; non-exported receiver; immutable
  PendingIntents; exact connection routing; two-step Always; process-death
  delivery guarantees documented in `docs/remote/NOTIFICATIONS.md`.
- Sensitive scopes assessment: `docs/remote/SENSITIVE_SCOPES.md`.

## 6. Residual risks and non-claims

1. **No third-party external audit.** Independent internal reviewer pass and
   owner validation are recorded; formal external certification is not claimed.
2. **Plaintext private-mode transport.** LAN HTTP is not encrypted; request
   signatures authenticate the phone but responses are unsigned. Use
   Tailscale/WireGuard private route or the TLS tunnel on untrusted networks.
3. **Tunnel provider trust.** OpenTunnel is a blind TLS relay but sees
   connection metadata and can deny availability; OpenTunnel does not forward
   client IPs, so unauthenticated pre-body address gates are shared on companion
   loopback (provider-level DoS remains a residual risk).
4. **Host filesystem mode remains broad.** Even with the credential-state
   denylist, `filesystem=host` grants read access to host-user files outside the
   denylist and folder creation across mounted disks; treat such devices as
   fully trusted.
5. **Compromised/unlocked phone.** No biometric gate or screenshot blocking;
   server-side revocation and 90-day default expiry limit the window. Removing
   the app does not revoke on the host.
6. **Manual pairing is TOFU without a scanned fingerprint.** Malicious QR can
   point to another server but proof/fingerprint checks fail unless QR keys
   match; manual pairing without fingerprint is trust-on-first-use.
7. **Host/account compromise.** Same-user malware can read runtime token,
   server key, device records and service credentials.
8. **No OS sandbox claim.** The engine's permission system is not an OS
   sandbox; OCX runs trusted local workflows with explicit approvals.
9. **Unsupported by design in this release:** remote terminal, file content
   writes/deletes, Git mutations, worktree creation, attachments/mentions, push
   notifications/FCM, automatic prompt resend, cloud adaptation of a powered-off
   host.
10. **Test scope.** Fuzzing of `/v1` parsing/SSE framing, multi-day tunnel
    stability, and formal multilingual WER/CER scoring are not claimed; owner
    real-device/cellular/real-voice validation passed (2026-12-16).

## 7. Verification evidence

- `bun test --cwd upstream/packages/cli test/remote-auth.test.ts test/remote-contract.test.ts`
  — 25 pass / 0 fail at this release tree (auth, contract, rate limiter,
  pairing disable, host-path denylist, restart/replay, host-binding).
- `OCX_REMOTE_INTEGRATION=1 bun test --cwd upstream/packages/cli test/remote-integration.test.ts`
  — live pinned-engine integration when a running engine registration is
  available (default-scope commands→403 test-drift corrected).
- Android `:app:testDebugUnitTest` — includes `ProtocolTest`,
  `PairingProofTest`, `PairingApiTest`, `ParseToolApprovalTest`,
  `NotificationContractTest`, `ParsingRobustnessTest`, `ChatStopUiTest`,
  `ModelsBusyTest`, `RemoteApiInterruptTest`, screenshot tests.
- `apksigner verify --verbose artifacts/ocx-remote-1.0.0.apk` — v2 signature
  verified; signer certificate fingerprint in `docs/remote/RELEASE.md`.
- Owner validation record: `docs/remote/PHYSICAL_VALIDATION.md` (real Android
  device, cross-network cellular, real voice input; 2026-12-16).
- CLI manual checks: unsigned/replayed/cross-project/traversal/revocation
  rejection, `remote status --json` token absence, `remote doctor` sensitive
  scope/host filesystem warnings.

## 8. Deployment requirements

1. Keep the companion loopback-only unless a Tailscale/private route or the
   consenting tunnel is configured.
2. Prefer tunnel or tailnet across untrusted networks; plain LAN HTTP is
   unencrypted.
3. Revoke devices immediately when lost; use `pairing=off` when not enrolling.
4. Treat `approvals`, `commands`, and `filesystem=host` as high-trust grants;
   review `docs/remote/SENSITIVE_SCOPES.md`.
5. Run `ocx remote stop` when remote access is not needed; if it reports
   `unverified`, no signal was sent — confirm the process manually.
6. Protect the host account, OCX state directory, release signing key and
   Android keystore; never commit private keys, QR codes or runtime files.
7. Treat the project-local release key according to
   `docs/release-signing.md` and `docs/remote/RELEASE.md`.
