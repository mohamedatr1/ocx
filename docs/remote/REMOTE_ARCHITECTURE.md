# OCX Remote architecture

Status: implementation for `1.0.0-rc.1`. Upstream is pinned to engine `v2.4.3`
(`4e517ca4987fd57daffef1b47dd16c31c165b114`). This document describes the code
in `overlay/packages/cli/src/remote/` and `remote/android/`.

## 1. What the pinned upstream provides

The audit found these real capabilities in `upstream/`:

| Capability | Upstream implementation | Reused by OCX Remote |
| --- | --- | --- |
| Local HTTP API | Effect HTTP server, `packages/server`, authenticated with Basic auth | Yes, from the host companion only |
| Service discovery | `~/.local/state/opencode/service.json` or channel file with URL/password/pid | Yes |
| Event feed | `GET /api/event`, SSE, volatile, no replay | Yes, filtered and re-streamed |
| Pairing | `POST /api/pair` issues a 5-minute single-use code; `GET /auth/connect/:code` redeems it | Codes and tunnel only; the issued credential is not given to Android |
| Auth | Shared server password, HD session token TTL 30 days, session cookie | Used by the host companion only |
| Sessions | Create/list/get/fork/prompt/interrupt, location-scoped | Yes |
| Messages | Projected history and live events | Yes |
| Permissions | List pending requests, reply once/always/reject | Yes, behind a separate scope and confirmation |
| Projects/worktrees | `/api/project`, `/api/worktree` | Yes |
| Files/VCS | Read/list/find, status, diff, session diff | Yes, confined to allowed project roots |
| PTY | REST create/update + WebSocket with one-use tickets | Not exposed in this release; host terminal remains local |
| Remote tunnel | `@opentunnel/client` 0.6.1, blind TLS bridge, per-route target | Yes, for the companion only; never the raw engine server |

Important limits of the upstream primitives:

- Upstream pairing creates a **server-wide session token**, valid for 30 days. It
  is not a per-phone identity and cannot be revoked individually; rotating the
  server password revokes every session.
- The upstream event feed is explicitly volatile. It has no durable replay
  cursor and a slow consumer can overflow it.
- Upstream has no device registry, Android client, push notifications, remote
  policy profiles, or mobile-specific capability negotiation.
- OpenTunnel is a hosted blind relay used by the pinned engine service. It is
  not a LAN discovery mechanism and does not itself authorize a device.

Consequence: giving the upstream session token to a phone would violate
device-specific revocation and least privilege. OCX Remote therefore does not
do that.

## 2. Components

```text
Android app (untrusted network client)
  │  HTTPS (tunnel) or authenticated WireGuard/Tailscale route (private)
  ▼
OCX Remote companion (public listener; signed device requests only)
  │  loopback HTTP + Basic auth + host-owned password
  ▼
Pinned OCX server (the only execution host)
```

Four deployable pieces:

1. **Desktop companion** — `ocx remote serve` (backgrounded by
   `ocx remote start`). Owns device identity, pairing, authorization, policy,
   rate limiting, audit, SSE filtering and the public listener.
2. **Protocol** — versioned `/v1/*` JSON and SSE surface. See
   [API_COMPATIBILITY.md](API_COMPATIBILITY.md).
3. **Android app** — native Kotlin/Compose client. Holds only a non-exportable
   ECDSA P-256 private key in Android Keystore.
4. **CLI** — `ocx remote ...` management commands. The admin API is a separate
   loopback listener and is never exposed by the tunnel.

The engine server itself remains bound to its existing interface. OCX Remote
never changes its bind address, never enables upstream `--remote`, never opens
a router port, and never forwards the upstream port.

## 3. Pairing and identity

1. `ocx remote pair` asks the companion to create a 12-character, 60-bit
   single-use code with a five-minute TTL and rate limits.
2. The terminal displays a QR containing:
   - `u`: reachable companion base URL;
   - `c`: pairing code;
   - `f`: ECDSA P-256 server identity fingerprint;
   - `s`: server public key;
   - `v=1`.
   It never contains the engine password, a provider key, or a device token.
3. Android generates a non-exportable ECDSA P-256 key in Keystore and posts the
   code, device metadata and public key to `/v1/pair`.
4. The companion marks the code used, creates a pending request and returns a
   256-bit poll token plus a signed server proof. Android verifies the proof
   against the public key from the QR. Pairing attempts are limited per code hash
   (5/min); pending state is memory-only.
5. The terminal displays the requesting device and prints sensitive-scope/
   host-filesystem warnings when policy grants `approvals`, `commands`, `delete`
   or `filesystem=host`. The owner approves or rejects. Approval is not implied
   by scanning; `pairing=off` blocks redemption and approval and invalidates
   outstanding offers/pending requests on reload.
6. Android polls with the poll token (limited per pairing ID 120/min), receives
   its device ID and scopes once the owner approves, then verifies the server
   proof binding code, device ID and public key. Terminal status is delivered
   once and then the poll token/request row is consumed. If the proof fails, the
   connection is discarded and the local key is deleted. After approval,
   deleting the pending row means a subsequent poll receives `pairing_expired`;
   approved device records persist across companion restarts.
7. Every subsequent request is signed over method, path+query, timestamp,
   nonce and body hash. The companion verifies the signature with the stored
   public key, rejects timestamps outside ±120 seconds and rejects reused
   nonces.

There is no bearer token in the QR, no bearer token in Android storage, and no
upstream password on the phone. Revocation removes the public key from the
server-side device registry; the next signed request fails immediately.

## 4. Authorization

The companion checks both device and route scope:

| Scope | Routes |
| --- | --- |
| `projects` | project list, project detail, diagnostics, `/v1/me` |
| `sessions` | session list/get/create/fork, agents/models listing |
| `chat` | prompt, interrupt |
| `commands` | explicit non-default command discovery/execution; templates can shell-interpolate |
| `delete` | explicit non-default file deletion capability (`fs.delete`); never granted by `files` |
| `files` | file list/read |
| `diff` | working-tree and session diffs, Git status |
| `approvals` | pending permissions, replies |
| `models` | agent/model switch |
| `terminal` | reserved; no terminal route is exposed in this release |

After scope authorization, the companion applies a method-aware capability check: `fs.read`, `fs.write`, `fs.delete`, `shell.exec`, `session.control`, `model.switch`, `command.execute` and `approval.decide`. `files` cannot delete; command execution requires `shell.exec` in addition to `command.execute`.

Sensitive grants are explicitly opt-in and assessed in
[SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md): `approvals` can authorize host tool
execution; `commands` can run registered host commands whose templates may
shell-interpolate (config change requires `--yes`/interactive confirmation);
`filesystem=host` exposes host files beyond project roots and requires explicit
consent (denylist protects companion/engine state and credential files such as
`service*.json`, `runtime.json`, `server-key.pem`, `devices.json`). `ocx remote
devices` marks sensitive scopes, pairing approval warns, and `ocx remote doctor`
warns for sensitive scopes/host mode. Existing devices do not silently gain new
scopes — re-pair after broadening policy.

Default paired scopes exclude `commands`, `terminal` and `delete`; `approvals` is opt-in because a phone
with that scope can authorize host tool execution. Effective scopes are the
intersection of the device grant and the current host policy. Device records also have an expiry
(default 90 days) and an owner-controlled project allowlist. Empty allowlist
means all projects visible to the local engine server; a non-empty list is
matched by project ID. The companion resolves every project and session from
the host; a client cannot submit an arbitrary directory.

File paths are relative, reject absolute paths and `..`, are resolved inside
the project root and are checked again after symlink resolution. Session IDs
are checked against the upstream project association. Prompt attachments and
agent mentions are rejected in this release rather than passed through without
a supported validation path.

## 5. Network architecture

### Private network mode

- Default bind is loopback.
- With `host=auto`, the companion binds the first Tailscale IPv4 address in
  `100.64.0.0/10` if one exists. Otherwise it binds loopback and warns that the
  address is not phone-reachable.
- `ocx remote pair --host <tailscale-ip>` sets an explicit private address.
- No router forwarding is created. No wildcard bind is used unless the owner
  explicitly configures `0.0.0.0`; that prints a warning.
- Android accepts cleartext HTTP only for loopback, the emulator host, or a
  CGNAT `100.64/10` address. Tailscale/WireGuard supplies transport encryption
  and peer authentication on that route.

### Secure tunnel mode

- `ocx remote pair --remote` requires explicit consent (or `--yes` in a
  non-interactive script) and enables a route through the same maintained
  OpenTunnel client used by the pinned engine.
- The tunnel targets `127.0.0.1:<companion port>`, never the engine port.
- OpenTunnel's TLS terminates in the companion process; the relay is a blind
  byte bridge and does not receive the certificate private key or plaintext
  HTTP. The relay operator can see connection metadata, route label,
  certificate names, source addresses and timing.
- The provider is `opentunnel.xyz` with the `0.6.1` MIT client. Availability and
  proxy requirements are operational dependencies. No hosted account is
  required by this release; existing OpenTunnel identity storage is reused.
- Android requires normal CA-validated TLS for `https://` URLs. It does not
  disable certificate validation.

Neither mode is claimed to make a stopped or sleeping computer reachable. The
host must be powered, online, running the engine service and the companion.
A changing public IP is handled at the tunnel or private-network layer; OCX
Remote itself does not perform NAT traversal.

## 6. Event and state synchronization

- Android opens one SSE stream per project while a session is open.
- The companion subscribes to the upstream volatile event feed. It drops events
  whose location is outside the project, and session events whose ID is not in
  the project session set. `session.created` adds the session; `session.deleted`
  removes it. Approval-bearing events re-check the current effective approvals
  scope at dispatch.
- Per-device streams are capped at 4 with the slot reserved synchronously before
  awaits; each stream closes at the device's `expiresAt`, on revocation, on
  companion stop, and when an admin config reload changes policy/allowlist so
  clients reconnect under current scopes.
- Every project stream starts with a `hello` event and sends heartbeats every
  20 seconds. The relay does not buffer missed upstream events.
- On reconnect Android reloads the authoritative session document, messages,
  permissions, agents and models before resuming live UI. It does not replay a
  prompt automatically. The app throttles event-driven reloads (≥1s) and home
  refreshes (≥10s), and uses cursor paging (latest 200 newest-first, **Load
  earlier** via `cursor.next`) for long transcripts.
- Prompt IDs are generated by Android in the upstream message-ID format and
  sent as the upstream prompt ID. A duplicate produces a conflict; the
  companion maps that conflict to "accepted" so a retry cannot enqueue twice.
  Android still shows an ambiguous state until the session reload confirms it.
- SSE events are used only for live progress; the REST projection is the
  source of truth after every interruption.

## 7. Failure behavior

| Failure | Behavior |
| --- | --- |
| Pairing code expired/reused | 401, no device created |
| Pairing rejected | Pending status `rejected`; key removed on Android |
| Pairing disabled mid-offer | Public redemption/admin approval return 403 `pairing_disabled`; offers cleared/pending expired on reload |
| Device revoked | Next signed request returns 401; active SSE streams closed immediately; unresponsive live companion refuses offline device edit |
| Clock skew > 2 min | 401; user must correct device clock |
| Request signed before companion restart | 401 (`before-start`); legitimate clients retry with a fresh timestamp |
| Companion stopped | Public listener closed; admin-verified process signaled; all remote requests fail; local engine unaffected. `stop` reports `unverified` without signaling if admin identity cannot be proved |
| Upstream stopped | Companion health remains but project/session calls fail with upstream error |
| Tunnel down | Local companion stays available; CLI reports failure; Android shows unreachable |
| SSE disconnect | Android reloads authoritative state after exponential backoff (1s→15s cap); status becomes Degraded after 3 failed probes, then Online after success |
| Prompt response lost | UI shows Unknown; explicit refresh required, no automatic resend |
| App process killed | Draft survives when encrypted storage is healthy; live stream and local notifications stop; next launch reloads and resumes an offline-opened chat after connect |
| Server restart | Device records/revocations/scopes/expiry persist; pending pairing offers/requests are dropped with `pairing_expired`; request timestamps before the new start are rejected; sessions reload |
| Config reload | Active SSE streams close and clients reconnect under the new policy; CLI fails loudly if live companion cannot apply/acknowledge the update |
| Notification process death | No system alerts while Android's app process is dead; reopening reloads approvals into Needs attention (see [NOTIFICATIONS.md](NOTIFICATIONS.md)) |

## 8. Deliberate non-duplication

OCX Remote does not implement a session engine, agent loop, tool runtime, model
adapter, file indexer, Git implementation, SSE protocol, TLS stack, WebSocket
protocol or tunnel protocol. It uses the pinned upstream implementation and
the maintained OpenTunnel client. The companion is an authorization and
filtering boundary around those primitives.

## 9. Current boundaries

- Supported upstream minor version: `2.4.x`; tested exactly `2.4.3`.
- Android does not yet expose a remote terminal. Terminal scope and data model
  are reserved; the host terminal stays local.
- File writes, attachment uploads, worktree creation and Git mutations are not
  exposed.
- Notifications are local to the Android process; there is no FCM/push relay.
- There is no server-signed HTTP response envelope. TLS protects tunnel
  responses; private mode relies on the encrypted WireGuard/Tailscale path.
- Owner field validation on a physical Android device, cross-network cellular
  connectivity and real voice input passed on 2026-12-16; see
  [PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md). Connectivity testing and
  poor-network recovery procedures are in
  [CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md).
- Security review status: an isolated-reviewer pass over companion/protocol and
  Android is recorded in `REMOTE_SECURITY_AUDIT.md` (independent internal
  review, not a third-party human audit).
