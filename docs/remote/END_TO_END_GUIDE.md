# OCX Remote — End-to-End Guide

Status: production release **`1.0.0`** (Android app `dev.ocx.remote`,
versionCode 4), pinned to engine **`v2.4.3`**
(`4e517ca4987fd57daffef1b47dd16c31c165b114`). This guide introduces OCX Remote
from first principles through daily operation and internals, then points at the
narrower reference documents in `docs/remote/`.

> Validation: owner field testing on a physical Android device, cross-network
> cellular connectivity and real voice input passed (2026-12-16; see
> [PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md)). An isolated-reviewer
> security pass covered companion/protocol and Android; findings were fixed and
> recorded in `REMOTE_SECURITY_AUDIT.md` (independent internal review, not a
> third-party human audit).

## Contents

1. [What OCX Remote is](#1-what-ocx-remote-is)
2. [The big picture](#2-the-big-picture)
3. [Quick start](#3-quick-start)
4. [The full end-to-end flow](#4-the-full-end-to-end-flow)
5. [Pairing and identity](#5-pairing-and-identity)
6. [Request authentication and authorization](#6-request-authentication-and-authorization)
7. [Network modes](#7-network-modes)
8. [Inside a session end to end](#8-inside-a-session-end-to-end)
9. [Android app tour](#9-android-app-tour)
10. [Host companion internals](#10-host-companion-internals)
11. [The `/v1` API surface](#11-the-v1-api-surface)
12. [Device management, policy, and operations](#12-device-management-policy-and-operations)
13. [Security model and trust boundaries](#13-security-model-and-trust-boundaries)
14. [Build, release, and verification](#14-build-release-and-verification)
15. [Troubleshooting](#15-troubleshooting)
16. [Limitations and non-goals](#16-limitations-and-non-goals)
17. [Source map](#17-source-map)
18. [Glossary](#18-glossary)
19. [Related documents](#19-related-documents)

---

## 1. What OCX Remote is

OCX Remote is a **native Android control surface** for the OCX engine running on
your own computer. It is not a cloud service and not a port of the engine.

The mental model is a signed console:

```text
Computer = execution host           Phone = remote console
─────────────────────────           ──────────────────────
engine service (OCX 2.4.3)   <───>  OCX Remote Android app
  sessions, agents, tools            projects, chat, approvals,
  files, diffs, permissions          files, diffs, notifications
  all state and credentials
```

The computer owns everything that matters: session state, the agent loop, tool
execution, provider credentials, source code, Git history, and the permission
system. The phone sends signed commands to a host-side **companion** and renders
confirmed state that the host reports back. The companion is a narrow
authorization and filtering boundary in front of the engine's loopback HTTP API.

Design principles, in order:

1. **The host stays the source of truth.** Every REST read is authoritative;
   SSE events are a live-progress convenience, never the durable record.
2. **No long-lived bearer credential on the phone.** The phone holds only a
   non-exportable ECDSA P-256 private key in Android Keystore and signs every
   request. There is no bearer token in the QR code, in Android storage, or in
   the companion's device registry.
3. **Least privilege per device.** Each paired phone has its own key, its own
   scope grant, an expiry, an optional project allowlist, and can be revoked
   individually and immediately on the host.
4. **The engine password never leaves the computer.** The companion is the only
   component holding the engine's Basic-auth password and talks to the engine
   over loopback.
5. **Don't rebuild what upstream already does.** OCX Remote implements no
   session engine, agent loop, tool runtime, model adapter, file indexer, Git
   client, SSE protocol, TLS stack, or tunnel protocol. It reuses the pinned
   engine and the maintained OpenTunnel client.
6. **Be honest about boundaries.** Host-bound execution means a powered-off
   computer runs nothing. No FCM push relay, no remote terminal, no remote file
   writes, no automatic prompt resend, and no claim of end-to-end encryption
   beyond TLS or a private WireGuard/Tailscale route.

---

## 2. The big picture

### Components

```text
Android app (untrusted network client)
  │  HTTPS through the companion's tunnel, or authenticated
  │  WireGuard/Tailscale/LAN route in private mode
  ▼
OCX Remote companion (public listener; signed device requests only)
  │  loopback HTTP + Basic auth + host-owned password
  ▼
Pinned OCX engine server (the only execution host)
```

| Piece | Where it runs | Responsibility |
| --- | --- | --- |
| **Desktop companion** | Host: `ocx remote serve`, backgrounded by `ocx remote start` | Device identity and registry, pairing state machine, request auth, scope and capability checks, policy, rate limits, audit log, SSE filtering, public listener, optional tunnel route |
| **Admin API** | Host: separate loopback-only listener | Pairing approval/rejection, device rename/revoke/revoke-all, shutdown. Bearer-protected with a 256-bit token in a `0600` runtime file; never exposed by the tunnel |
| **Protocol `/v1`** | Companion public listener | Versioned JSON + SSE surface; see [API_COMPATIBILITY.md](API_COMPATIBILITY.md) |
| **Android app** | Phone | Native Kotlin/Compose client; Keystore key, request signing, chat, approvals, files, diffs, notifications |
| **CLI / TUI surface** | Host terminal | `ocx remote …` commands and TUI `/pair` flows |

The engine server keeps its existing interface: OCX Remote never changes its
bind address, never enables upstream `--remote`, never opens a router port, and
never forwards the engine port to the network.

### Request path in one paragraph

The phone resolves the saved companion URL, builds a request, signs it with its
Keystore key, and sends it through the tunnel (HTTPS) or private route. The
companion's public listener authenticates the device from the signed headers,
checks timestamp and nonce, applies the device's effective scopes (intersection
of its grant and host policy), applies a method-aware capability check, resolves
any project/session IDs against the host, and then forwards a narrowly formed
request to the engine over loopback Basic auth. Responses pass back through the
companion; nothing in the response is trusted out of shape by the phone — it is
re-rendered as known types.

### Pairing path in one paragraph

The desktop creates a short-lived, single-use code and displays a QR that
contains the companion URL, code, and server identity fingerprint (never a
password or token). The phone generates a Keystore key, submits the code and
its public key, and receives a one-use poll token plus a signed server proof.
The owner approves the pending device on the computer. The phone polls, verifies
the server proof binding the code, device ID and its own public key, and saves
the connection. Only then does the device ID become usable for signed requests.

---

## 3. Quick start

### On the computer

```bash
ocx service start                  # start the engine if not running
ocx remote start                   # start the companion (detached background process)
ocx remote pair                    # prints QR, code, link; waits for approval
```

For a different network (cellular, no private route), enable the secure tunnel
with explicit consent:

```bash
ocx remote pair --remote
```

For an explicit private address (Tailscale or LAN) instead of auto-detection:

```bash
ocx remote start --host 100.x.y.z
ocx remote pair --host 100.x.y.z
```

`ocx remote doctor` prints every candidate address, the bind mode, and whether
the live pairing URL answers locally. The companion listens on TCP `47831` by
default (`ocx remote config --set port=…` changes it).

From the TUI, `/pair` writes a local browser page with the QR, copy-code and
copy-link buttons, a host connection test, and an expiry countdown; after the
phone scans, `/pair pending` lists the request and `/pair approve` approves it.

### On Android

1. Install the release APK from `artifacts/ocx-remote-1.0.0.apk` (or build
   `remote/android`; see [ANDROID_BUILD.md](ANDROID_BUILD.md)).
2. Open **OCX Remote → Add your computer → Scan QR**.
3. If the camera cannot scan, use **Enter address and code**, paste the
   `ocx://pair?…` link printed by the host, and use **Test connection**.
4. Approve the device on the computer (interactive prompt or `--yes` for
   automation; TUI uses `/pair pending` then `/pair approve`).
5. Grant the Android notification permission when prompted (needed on Android
   13+ for approval alerts).
6. Open a project and continue or start a real session.

### What "working" looks like

- `ocx remote doctor` reports the engine service, companion, pairing endpoint,
  private route, bind mode, tunnel consent, and device store as `ok`.
- On the phone, Settings → Current device shows the device ID, host identity
  fingerprint prefix, scopes, and credential expiry; Settings → Diagnostics
  shows the endpoint, upstream version, protocol, and last sync.
- Home shows your projects, recent sessions, and any pending approvals under
  **Needs attention**.

---

## 4. The full end-to-end flow

This is the complete lifecycle from cold state to revoking a phone.

### Step 0 — Prerequisites

- The computer is powered, awake, online, running the engine service and the
  companion (`ocx remote start`).
- The phone can reach the companion URL: same private LAN with AP isolation
  off, the same tailnet, or the tunnel endpoint.
- The phone and computer clocks agree within ±120 seconds.

### Step 1 — Host services start

`ocx remote start` launches the background companion (`ocx remote serve`). The
companion:

1. reads its config from `~/.local/state/ocx/remote/config.json` and device
   registry from `devices.json`;
2. discovers the engine registration in the OCX state directory and checks the
   engine version gate (upstream minor `2.4`, tested `2.4.3`);
3. opens the public listener on the configured host/port (loopback by default);
4. opens the loopback-only admin listener with a fresh 256-bit bearer token
   written to `runtime.json` (mode `0600`);
5. if tunnel mode is enabled, attaches one OpenTunnel route targeting
   `127.0.0.1:<companion-port>` — never the engine port.

### Step 2 — Pairing offer

`ocx remote pair` asks the companion's admin API to create an offer: a
12-character, 60-bit, single-use code with a 5-minute TTL. The CLI prints the
reachable base URL, code, expiry, fingerprint, and a complete `ocx://pair?…`
link; it also writes a high-contrast SVG QR to
`~/.local/state/ocx/remote/pairing-qr.svg`.

### Step 3 — Phone submits code and public key

The app parses the QR/link strictly (`ocx://pair?v=1`), validates that the URL
is HTTPS, loopback, a private LAN range, or a Tailscale `100.64.0.0/10` address,
generates a non-exportable ECDSA P-256 key in Android Keystore, and calls
`POST /v1/pair` with the code, device name, platform, app version, and public
key. The companion validates format, rate limits, and code validity, marks the
code used, creates a pending request, and returns a pairing ID, a 256-bit poll
token (valid for status polling while pending; terminal results are delivered
once and then consumed), and a signed server proof. Pairing attempts are limited
to 5/minute per code hash; polling is limited to 120/minute per pairing ID. If
the companion restarts before approval is collected, the poll returns 404
`pairing_expired` ("expired or the companion restarted") and a new code is
required. `pairing=off` blocks public redemption/approval and invalidates
outstanding offers/pending requests on config reload.

### Step 4 — Owner approval

The pending device appears on the desktop (CLI prompt, TUI `/pair pending`, or
admin API). The owner approves or rejects. Scanning the QR alone approves
nothing. On approval the companion creates a `DeviceRecord` with the device ID,
public key, scopes, creation/expiry timestamps, and last-seen tracking.

### Step 5 — Phone verifies the server and stores the connection

The phone polls `GET /v1/pair/:id?token=…` with the one-use poll token. On
approval it receives its device ID and scopes and verifies the server proof with
the server public key from the QR:

```text
OCX-PAIR1
<code>
<deviceID>
<devicePublicKey>
<timestamp>
```

The signature is `SHA256withECDSA`. If the proof fails, the connection is
discarded and the local key deleted. On success the phone stores the host URL,
fingerprint, server public key, device ID, and granted scopes in encrypted
storage; the private key remains in Keystore.

### Step 6 — Signed steady-state requests

Every subsequent request carries:

```text
x-ocx-protocol: 1
x-ocx-device: <device ID>
x-ocx-timestamp: <unix time>
x-ocx-nonce: <random nonce>
x-ocx-signature: <base64 SHA256withECDSA signature over the canonical string>
```

The companion verifies the signature with the stored public key, rejects
timestamps outside ±120 seconds, rejects reused nonces (cached for 240
seconds), enforces per-device and per-IP rate limits, intersects device scopes
with host policy, and applies the route's required capability set.

### Step 7 — Opening the app

The app decides between onboarding (no saved connection) and the five-tab
console. On connect it validates the saved host URL, calls `GET /v1/health`,
refuses to continue if the host fingerprint changed, then loads projects, recent
sessions, and pending approvals per project (`GET /v1/projects`, sessions,
`GET /v1/projects/:id/approvals`). Home displays a hero host card with
connection health, **Needs attention** rows with inline approval actions,
recent sessions, projects, and the activity log.

### Step 8 — Opening a session

Selecting a session navigates to the chat screen and calls `GET /v1/projects/:id/sessions/:sid/messages`
with `limit=200&order=desc` — the **latest** 200 messages, newest first — plus
the session document, pending permissions, agents, models, and (when the device
has the `commands` scope) commands. The app opens one SSE stream per project
while a chat is open. Messages are rendered oldest-to-newest after receiving
them; older history loads on demand with a cursor.

### Step 9 — Prompt lifecycle

The composer sends `POST /v1/projects/:id/sessions/:sid/prompt` with the text,
a client-generated message ID in the upstream format, and delivery mode
(`steer`). The companion forwards to the engine. Upstream executes on the
computer; the phone receives live SSE events for text deltas, reasoning,
tool state, and status changes, then a final REST refresh confirms the
authoritative transcript. A duplicate message ID cannot enqueue a second turn:
the companion maps the upstream conflict to "accepted," while the app keeps an
ambiguous state until a reload confirms it. There is no automatic resend after
an ambiguous network result.

### Step 10 — Approvals and questions

When an agent requests permission, the engine emits an event; the companion
relays it to devices with the `approvals` scope. The phone surfaces the request
in three places:

- the chat's approval card (**Allow once** with confirmation, **Always allow**
  with confirmation, **Reject**),
- Home's **Needs attention** section where both **Allow once** and **Always**
  use an explicit second tap (**Confirm once / Confirm always / Cancel**) before
  replying,
- a local Android notification (backgrounded, permission granted, category
  enabled) with **Allow once**, **Always**, and **Reject** actions. Notification
  text is generic; **Always** opens a confirmation notification (**Confirm
  always / Cancel**) and only Confirm always sends `confirm: true`.

A decision is `once`, `always` (requires `confirm: true` in the payload) or
`reject`. The notification action is sent once for the exact saved connection
that raised the approval; it never falls back to another host. The host records
the decision in the audit log as `remote.permission.replied`. Host
questions/forms are likewise listed, answered, or cancelled from the chat card;
cross-session permission/form events from the project stream never mutate the
open chat or misattribute consent.

### Step 11 — Background and reconnect behavior

- While the app is in the foreground, Android suppresses system notifications
  (the UI itself is the live surface).
- In the background, the local `NotificationCenter` can alert on approvals,
  completed sessions, failures, and connection loss, subject to the user's
  per-category notification preferences and the Android 13+
  `POST_NOTIFICATIONS` grant.
- If the SSE stream drops, the app reconnects and reloads the authoritative
  session state before resuming live updates. Events are volatile and have no
  durable replay cursor.
- The Android foreground poll loop refreshes lists every 30 seconds online (or
  retries every 8 seconds offline); event-driven chat reloads are throttled to
  at least one second apart and home refreshes to at most once per 10 seconds.
- If the app process is killed, the encrypted draft survives (when encrypted
  storage is healthy); the live stream stops; local notifications stop entirely
  until the app is opened again. On launch, authoritative REST state reloads and
  pending approvals reappear in Needs attention. See
  [NOTIFICATIONS.md](NOTIFICATIONS.md) for the complete delivery-guarantee
  matrix.

### Step 12 — Revocation, stopping, and rotation

- `ocx remote devices revoke <device-id>` removes the public key from the
  registry, closes active SSE streams, and makes the next signed request return
  `401`. It is immediate and works regardless of the phone. Deleting the Android
  app does not revoke on the host. If the companion process is alive but its
  admin endpoint is unresponsive, revoke/rename/revoke-all refuse to edit
  `devices.json` offline rather than let the live process keep authorizing the
  device; wait/retry or stop it first.
- `ocx remote stop` closes both listeners and active streams, expires pending
  pairings, sets mode to `disabled`, disables the tunnel, and leaves the engine,
  sessions and device registry untouched. It signals the process PID only after
  the admin token proves it is this companion; a stale `runtime.json` with a
  reused PID is never killed and the command reports `unverified`. Starting
  again returns private mode; for tunnel deployments re-enable the route with
  `ocx remote config --set tunnel=on --yes` (or `pair --remote`). Existing device
  records then reconnect without re-pairing.
- `ocx remote config --set ...` reloads a running companion and fails loudly if
  it cannot apply or acknowledge the saved policy. A successful reload closes
  active SSE streams so clients reconnect under the new scopes/allowlist;
  `pairing=off` blocks redemption/approval and invalidates offers/pending.
- Rotating the engine password invalidates the companion's upstream Basic
  credentials; update the service and restart the companion.
- Re-pairing creates a new device key; revoke the old device explicitly.
- After a restart, requests whose signed timestamp predates the new companion
  start are rejected (`before-start`); clients retry with a fresh timestamp.
- Full upgrade/rollback/de-registration procedures:
  [COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md).

---

## 5. Pairing and identity

### QR / link format

```text
ocx://pair?v=1&u=<base-url>&c=<code>&f=<fingerprint>[&s=<server-public-key>]
```

| Field | Meaning |
| --- | --- |
| `v` | Protocol version. Unknown versions are rejected. |
| `u` | Companion base URL. Must be HTTPS, loopback, private LAN (`10/8`, `172.16/12`, `192.168/16`), link-local, or Tailscale `100.64.0.0/10`. |
| `c` | 60-bit single-use pairing code (12 characters), 5-minute default TTL. |
| `f` | SHA-256 fingerprint of the companion's ECDSA P-256 identity. |
| `s` | Optional base64 SPKI DER server public key. The TUI omits it to keep the QR compact; the app verifies the fingerprint and retrieves the key in the pairing response. |

The QR never contains the engine password, provider keys, admin token, device
private key, or a long-lived bearer credential.

### Key material

| Key | Algorithm | Where it lives | Exportable? |
| --- | --- | --- | --- |
| Server identity | ECDSA P-256 | `~/.local/state/ocx/remote/server-key.pem` (`0600`) | Host file; replace changes fingerprint |
| Device identity | ECDSA P-256 | Android Keystore (alias `ocx_remote_key_<connectionId>`) | Non-exportable, sign-only |
| Admin bearer token | 256-bit random | `runtime.json` (`0600`) | Loopback only |
| Poll token | 256-bit random | Returned once to phone during pairing | One-use |

### Proof of server identity

The pairing response includes an ECDSA signature over

```text
OCX-PAIR1
<code>
<deviceID>
<devicePublicKey>
<timestamp>
```

Android verifies it against the server public key from the QR (or the
self-consistent key fetched during manual pairing). This binds the pairing code,
the approved device ID, and the phone's own public key to the host's identity.

### Manual fallback and trust-on-first-use

Manual entry accepts an address and short code; the fingerprint field is
optional. Without a fingerprint, the app verifies the server's self-consistent
identity proof and pins the returned fingerprint, but has no independent
fingerprint to compare. That is trust-on-first-use — use the QR when possible.
The host address restrictions still apply.

### Expiry defaults

| Item | Default | Configurable |
| --- | --- | --- |
| Pairing code | 300 seconds | `--set pairing-ttl=<60–900>` |
| Device credential | 90 days | `--set device-ttl=<1–3650>` |
| Request timestamp window | ±120 seconds | fixed |
| Companion-start guard | timestamp before current start rejected (`before-start`) | fixed |
| Nonce replay protection | 240 seconds | fixed |
| Pairing on/off | on (off blocks redemption/approval and invalidates offers/pending on reload) | `--set pairing=off|on` |
| Pairing poll token | 256-bit, terminal result delivered once then consumed | fixed |

---

## 6. Request authentication and authorization

### Signed headers

Every public route except `GET /v1/health`, `POST /v1/pair`, and
`GET /v1/pair/:id` requires the five `x-ocx-*` headers listed in
[Step 6](#step-6--signed-steady-state-requests). The canonical signed string is:

```text
OCX1
<METHOD>
<path?query>
<timestamp>
<nonce>
<sha256(body)>
```

Signature: `SHA256withECDSA` over that string, base64-encoded. The companion
rejects an unknown or revoked device, a revoked/expired record, timestamps
outside ±120 seconds, reused nonces, and signatures that fail verification with
the stored public key.

### Scopes and capabilities

Device scopes gate route groups; effective scopes are the intersection of the
device grant and the current host policy. After scope checks, a method-aware
capability matrix applies on top.

| Scope | Capabilities | Typical routes |
| --- | --- | --- |
| `projects` | `project.read` | `/v1/me`, `/v1/diagnostics`, project list/detail, worktrees |
| `sessions` | `session.read` | session list/get/create/fork, agents/models listing, event stream, session approval list |
| `chat` | `session.control` | prompt, interrupt |
| `files` | `fs.read`, `fs.write` | file list/read, host roots/files, folder creation when host mode is on |
| `diff` | `diff.read` | git status, working-tree diff, session diff |
| `approvals` | `approval.decide` | pending permissions, replies, forms, project approvals |
| `models` | `model.switch`, `session.read` | agent/model switch |
| `commands` | `command.execute`, `shell.exec` | registered command discovery/execution (non-default) |
| `delete` | `fs.delete` | reserved; no remote deletion route exposed (non-default) |
| `terminal` | `shell.exec` | reserved; no terminal route exposed (non-default) |

The full capability list also includes `network.fetch` (reserved). The default
device grant is:

```text
projects, sessions, chat, files, diff, models
```

`approvals` is **opt-in** because a phone with it can authorize host tool
execution. `commands` is an explicit high-trust grant — command templates can
shell-interpolate upstream, and per-command approval is not implemented. A
device created before a policy change does not gain the new scope
automatically; re-pair or adjust the policy and device grant deliberately.
`terminal` and `delete` are rejected as policy settings in this release.

### Policy and project confinement

- Host policy (`config.json`) stores allowed scopes, allowed projects, device
  TTL, filesystem mode, terminal flag, tunnel consent, and mode.
- A non-empty `policy.allowedProjects` list restricts visible projects by project
  ID. Empty means every project visible to the local engine.
- The companion resolves projects and sessions from the host. A client cannot
  submit an arbitrary directory; project IDs and session IDs are never treated
  as filesystem paths.
- Project file paths are relative, reject absolute paths and `..`, resolve
  inside the project's canonical/worktree roots, and are re-checked after symlink
  resolution. Previews check the sensitive-name filter on both the requested
  relative path and the canonical realpath target (blocking symlink aliases to
  `.env`/credentials), stat the file against the 2 MiB cap before reading, and
  use a bounded upstream raw read.
- Host-wide filesystem browsing (`filesystem=host`) is **off by default**
  (`filesystem=project`) and must be opted into explicitly with
  `ocx remote config --set filesystem=host --yes` (also requires a device with
  `files` scope). In host mode, absolute paths are only accepted after realpath
  containment to enumerated roots; folder creation accepts a single basename and
  re-checks the created real path. Protected host credential/state directories
  (OCX state/config, remote companion state, upstream engine state) and
  `service*.json`/`runtime.json`/`server-key.pem`/`devices.json` basenames are
  denied in listing, preview and folder creation. Even so, treat any device with
  `files` under host mode as fully trusted: it can read other host-user files
  and create folders on mounted disks. Full risk assessment:
  [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).
- Prompt validation: 1–100,000 characters; the client message ID must match the
  upstream format; attachments and agent mentions are rejected in protocol v1.

---

## 7. Network modes

OCX Remote supports two explicitly separate routes. Neither opens a router
port, and neither exposes the raw engine server.

### Mode A — private network

Use Tailscale/WireGuard, or a trusted private LAN.

```bash
ocx remote start --host 100.x.y.z
ocx remote pair --host 100.x.y.z
```

- Default bind is loopback. With `host=auto`, the companion prefers a detected
  Tailscale CGNAT address, then a private LAN address, then loopback. `--host`
  overrides; `0.0.0.0` warns because it binds every interface.
- On this route, HTTP is the companion's public listener speaking plain HTTP at
  the network layer; WireGuard/Tailscale supplies encryption and peer
  authentication. On a plain LAN, HTTP is unencrypted — use only a trusted
  network, or prefer Tailscale or the tunnel.
- Android accepts cleartext HTTP only for loopback, the emulator host, a
  Tailscale `100.64/10` address, private ranges, link-local, or `.local`/`.lan`
  hostnames. HTTPS always uses system CA validation; there is no trust-all
  manager.
- Pairing verifies the host's ECDSA identity, so another machine cannot
  impersonate the pinned host even on a LAN.

### Mode B — secure tunnel (OpenTunnel)

```bash
ocx remote pair --remote          # first time: explicit consent prompt
ocx remote pair --remote --yes    # automation: explicit consent flag
```

- The companion binds loopback and asks the maintained `@opentunnel/client`
  (`0.6.1`, MIT) to attach one route to `127.0.0.1:<companion-port>`. The
  public URL is `https://<random-route>.<tunnel-hostname>`.
- The tunnel target is always the companion port — never the engine port.
- The relay is a blind TLS byte bridge. TLS terminates inside the companion
  process, which holds the certificate private key; the relay does not see HTTP
  plaintext or the private key. The relay operator can observe connection
  metadata, route label, certificate names, source addresses and timing, and
  can deny service.
- Provider availability and proxy requirements are operational dependencies.
  If the tunnel is down, the loopback listener stays up and the CLI reports the
  failure; nothing else is exposed.

### Reachability reality

Neither mode makes a sleeping or powered-off computer reachable. The host must
be powered, online, running the engine service and the companion. OCX Remote
does not perform NAT traversal; a changing public IP is handled by the tunnel or
the private network layer.

---

## 8. Inside a session end to end

### Session list and child (subagent) sessions

The session index comes from `GET /v1/projects/:id/sessions`, backed by the
engine's session store, filtered to the project. Child sessions created by
subagents are included rather than hidden: the list marks them and they can be
opened as their own transcript. Session rows show a status marker:

| Marker | Meaning |
| --- | --- |
| `RUN` | Session is currently busy |
| `OK` | Outcome succeeded |
| `ERR` | Outcome failed |
| `SUB` | Child/subagent session (when idle) |
| `IDLE` | No busy/outcome/child marker |

Projects also expose worktree directories; the project detail screen lists them
and creates sessions in the project or a worktree.

### Opening a chat

`openSession` loads several pieces in parallel:

- the session document,
- the latest message page: `messagesPage(..., limit = 200, order = "desc")`,
- pending permissions for the session,
- agents and models (and commands when the scope allows),
- and starts the project SSE stream.

A long transcript therefore opens at the newest messages instead of the oldest
200, so a 600-message session shows the current conversation immediately.

### Loading earlier history (cursor paging)

Older history is paged backwards on demand. The engine's message endpoint uses
an opaque cursor token that embeds the order and direction it was minted with.
Two rules matter:

1. A cursor cannot be combined with an `order` query parameter — the engine
   returns `400 InvalidCursorError`. The client omits `order` whenever a cursor
   is present.
2. For a newest-first (`desc`) page, the **older** page cursor is the `next`
   field of the response cursor object (and `previous` points the other way).
   The app stores the last page's `cursor.next` as `earlierCursor` and walks
   backwards one 200-message page at a time.

When a page comes back, the client reverses it into chronological order,
de-duplicates by message ID when merging, and appends it above the current
messages. This was verified against a live 612-message session: 5 pages, 612
unique messages.

### Live updates (SSE)

`GET /v1/projects/:id/events` returns `text/event-stream`:

```text
retry: 3000
event: hello
data: {"protocol":1,"projectID":"...","at":"..."}

: heartbeat 177...

data: {"id":"evt_...","type":"...","data":{...}}
```

- The companion subscribes to the engine's volatile event feed, filters by
  project location roots and the known project session set, tracks
  `session.created` / `session.deleted`, and emits `connected` on upstream
  connect and periodic heartbeats.
- The feed is explicitly volatile: no durable replay cursor, no buffered
  catch-up. On reconnect the app reloads authoritative REST state (session,
  messages, permissions, forms, agents, models) before resuming live UI.
- Events used by the app include message creation/updates, text deltas (batched
  into a 35 ms flush), tool state changes, session status/title changes,
  permission asked/replied, form/question events, and session errors/completion.
- The client only refreshes known artifact lists and shows unknown event types
  as no-ops rather than corrupting state.

### Streaming model in the app

The repository keeps a single `ChatState` with messages represented as typed
entries:

| Entry | Rendered as |
| --- | --- |
| `User` | User bubble with text |
| `Assistant` | Markdown text, collapsible reasoning, tool cards, optional error, agent/model label |
| `System` | Muted system line (including compaction) |
| `Shell` | Tool-style card from shell message fields |

Tool cards are expandable: the collapsed header shows name, status, and a short
input preview; expanding shows output (or error) and input code blocks, capped
for display. Text updates are coalesced; event-driven reloads are debounced and
throttled (at least 1 second apart) so streaming cannot burn the request budget.

### Subagent work inside a transcript

A `task` tool part is parsed for its child session metadata. In the chat:

- The tool card title reads `Subagent · <description>` (description extracted
  from the input JSON when present; otherwise `Subagent`).
- The card shows status, expandable output/input, and an
  **Open subagent session** action when the tool metadata carries the child
  session ID.

Opening it navigates to `chat/<projectId>/<childSessionId>` so the subagent's
own transcript can be inspected. Back returns through the normal nav stack.

### Prompts, steering, and stopping

- Sending a prompt validates length and non-emptiness in the app, stores the
  draft semantics locally, and posts the prompt with a generated client message
  ID in the upstream format and delivery `steer`.
- The session is marked running, a pending user message is shown immediately,
  and a 250 ms debounce refresh plus SSE updates reconcile the real transcript.
- Stopping calls the interrupt route and clears `stopping` on completion.
- On failure, the app surfaces the host error and restores the composer text
  when appropriate. Ambiguous outcomes stay visible as unknown; refresh is
  explicit.

### Approvals and forms

- Pending permission requests carry an ID, session ID, action, resource list,
  message/source, and (when loaded from one) the project context.
- Decisions are `once`, `always` (payload includes `confirm: true` from the app),
  and `reject`. The companion validates the decision and forces explicit
  confirmation for `always`.
- Once resolved (by this phone, another device, or the desktop), subsequent
  session refreshes remove the approval from `chat.approvals` and
  `app.attention`.
- Host question forms can be answered with a JSON object or cancelled with an
  optional message; the chat renders a question card for them.

### Slash commands

The composer recognizes local app commands (for example `/help`, `/status`,
`/files`, `/diff`, `/model`, `/models`, `/agent`, `/agents`, `/sessions`,
`/projects`, `/new`, `/pair`, `/stop`, `/voice`, `/mic`, `/questions`, `/clear`)
that navigate or perform client actions. Any other registered engine command is
forwarded to the active session only when the device has the explicit
non-default `commands` scope; otherwise the app explains that the host command
is unavailable.

### Files, host files, and diffs

- **Files** browses the project tree and previews file content (read-only).
- **Computer** (host files) appears when host filesystem mode is enabled on the
  host: browse allowed roots, create a folder, preview files, and start a new
  session in a chosen folder.
- **Changes** shows Git status, working-tree diff, and per-session diff when
  opened from a chat.
- Diff parsing is local; large payloads are truncated for display.

### Drafts, reconnect, and app lifecycle

- Draft text is saved per session in encrypted local storage and restored on
  reopen.
- The app's foreground lifecycle loop reloads projects/home every 30 seconds
  online, retries connection every 8 seconds while offline, and refreshes chats
  on demand.
- Leaving the app cancels the event stream; the host engine and companion keep
  running. Trusted state is re-read on the next foreground.

---

## 9. Android app tour

Package `dev.ocx.remote`, min SDK 26, target/compile SDK 35, Kotlin 2.0.21,
Jetpack Compose Material 3. The UI is a dark/light tonal console with Geist and
Geist Mono bundled under the SIL Open Font License 1.1
(`remote/android/third_party/geist-OFL.txt`).

### Navigation

A Material 3 bottom navigation bar is shown on the five top-level tabs:

```text
Home | Projects | Sessions | Activity | Settings
```

Detail destinations (project, chat, files, host files, diffs, pairing) hide the
bottom bar and show a back arrow. System Back pops the stack. The app uses a
NavHost with typed routes:

```text
home
projects
sessions
activity
settings
pair
project/{projectId}
chat/{projectId}/{sessionId}
files/{projectId}
hostfiles/{projectId}
diff/{projectId}
diffSession/{projectId}/{sessionId}
```

Notifications carry `projectId` and `sessionId` extras; `MainActivity` turns
them into a chat deep link when the connection is ready.

### Onboarding and pairing flow

- **Onboarding** appears when no saved connection exists: a brief explanation
  and **Add your computer**.
- **Pairing flow** offers **Scan QR** with a camera analyzer that validates the
  `ocx://pair?…` payload, shows parse/validation errors below the frame, and
  re-arms after a short delay so a corrected QR can be scanned without leaving
  the screen. **Enter address and code** supports manual entry, pasting the
  full link, optional fingerprint, and **Test connection** against `/v1/health`.
- The pairing screen reflects stages: Preparing, Waiting for approval,
  Verifying (server proof), Connected, Failed. On failure after proving, the
  local key is deleted. Camera permission is requested when scanning; a
  denied permission states what is needed.

### Home

- **Host hero card**: connection status strip (Online / Connecting / Offline /
  Degraded), host name/version, address, device identity summary, and quick
  actions (**Refresh** or **Reconnect**, **Files**, **Settings**).
- **Needs attention**: each pending approval shows action, session title when
  known, resource/message, and inline **Allow once / Always / Reject** buttons.
  Tapping **Always** swaps to **Confirm always / Cancel** so an always-allow is
  never a single accidental tap. Tapping the row opens the related chat when the
  project can be resolved. If the approval's project cannot be determined, the
  app does not guess another project; the row remains actionable inline.
- **Recent sessions**: up to 100 recent sessions across projects, newest first,
  with status marker, title, project/directory, and relative update time.
- **Projects**: up to six projects with directory and session counts; **See all**
  opens the projects tab.
- **Activity log** row opens the Activity tab and shows the recent event count.
- Error text and empty states distinguish "no sessions loaded because offline"
  from "no data from host". Loading rows indicate in-flight list fetches.

### Projects and project detail

- **Projects** lists all visible projects with search, directory, and VCS pill;
  an add/computer action opens pairing.
- **Project detail** shows the project header, VCS/status pills, session count,
  worktree count, worktree directory list (up to three), **Files** and
  **Changes** buttons, a search field (debounced session search on the host),
  and the project's sessions with rename on long-press and a **New** action.
- **New session** opens a dialog that asks for an optional title and creates the
  session with the project's default agent, then navigates straight into chat.
  Worktree directories are listed for context; creating a session in a chosen
  arbitrary folder (`createSessionInDirectory`) lives in the **Computer / host
  files** screen ("new session here") when host filesystem mode is enabled.
- List calls fail soft: a worktree or session request failure shows an error
  banner/empty state instead of crashing the screen.

### Sessions

A flat, searchable session list across projects with status, title, project,
and time. Selecting a session opens its chat. This tab is the full index behind
Home's "See all".

### Activity

An in-app event feed of session/approval/question milestones (started, stopped,
approval requested/decided, question asked/answered, errors, completion). Items
open the related session when both IDs are known. This is separate from the
host's audit log (`ocx remote logs`).

### Settings

- **Computers**: saved connections with active host marker, device ID prefix,
  tap to activate, **Add another computer**, and **Remove this computer** (with
  a warning that removing the app connection deletes the local Keystore key
  while the host device record remains until revoked with
  `ocx remote devices revoke <device-id>`).
- **Current device**: device name/ID, host identity fingerprint prefix, granted
  scopes, credential expiry, and the exact
  `ocx remote devices revoke <device-id>` command to run on the host.
- **Appearance**: System / Light / Dark theme preference.
- **Notifications**: Android notification permission row (when not granted),
  per-category toggles (approval required, session completed, task failed,
  connection lost), and a note that notifications are generated locally while
  the app process is alive with no push provider.
- **Diagnostics** (collapsible "Connection and protocol"): connection status
  pill, endpoint, upstream version, protocol version, last sync, project count,
  and any current error.
- **About**: app version, protocol label, host requirement line, and "Independent
  remote layer for OCX. The computer remains the execution host."

### Chat

The chat screen is the densest surface:

- Top bar with back arrow, session title, project/session subtitle and token
  usage, plus **Refresh**, **Files**, and **Diff** icon actions; a connection
  banner appears under the bar when offline/degraded, and an "Agent running"
  strip appears while the session is busy. Other navigation (sessions,
  projects, new session, pair) is available through the local slash commands.
- Transcript: user bubbles, assistant messages with Markdown rendering
  (tables/code blocks supported), collapsible reasoning, expandable tool cards,
  shell cards, system/compaction rows, error strips.
- Approvals and host questions are rendered as cards at the top of the
  conversation while pending, with inline decision actions and confirmation
  steps for always-allow.
- **Load earlier** appears while `earlierCursor` is present and prepends older
  pages; a loading state prevents duplicate requests.
- Session config sheets for agent and model selection (searchable lists),
  showing the current selection and letting the user switch through the host.
- Composer: multiline text with send button, stop button while running, draft
  persistence per session, slash-command palette, attach-style actions for
  navigation, and **voice dictation** through the phone's speech recognizer
  (`RECORD_AUDIO` permission requested on demand, language preference
  supported).
- Scroll-to-bottom affordance when the list is not at the bottom; incremental
  streaming updates keep position stable.
- Empty chat shows suggestions/command palette and prompt templates instead of
  a blank screen.

### Files, Computer (host files), and Changes

- **Files**: project file browser with current-path display, directory filter,
  folder navigation, file preview, binary/large-file guards, and a link to the
  Computer (host files) screen.
- **Computer** (host files): root picker when several roots exist, folder search
  and parent navigation, file preview, **New folder** creation, and **New
  session in this folder** (plus a new session from a host file). Shows "Host
  files unavailable — enable host filesystem access on the computer" when the
  host policy disables it. Requires the `files` scope and host
  `filesystem=host` mode.
- **Diff**: working-tree and session diff with syntax-aware additions/deletions
  rendering, file headers, and status summary.

### Notifications and the approval action receiver

Local notification behavior (no FCM/push service):

- Channels: `attention` (high importance — approvals, completed sessions,
  failures) and `connection` (default — host reachability). Badges enabled.
- Notifications post only while the app is not foregrounded
  (`AppVisibility.foreground == false`) and the category preference is enabled.
  A missing `POST_NOTIFICATIONS` grant on Android 13+ suppresses them; the app
  requests it once on first main-activity creation and Settings has an inline
  request row.
- Approval notifications use generic text ("Approval required" / "A remote
  session is requesting approval. Open OCX Remote to review."), a content intent
  that opens the chat via validated identifier extras, and three actions:
  **Allow once**, **Always**, **Reject**.
- Action taps go to `ApprovalActionReceiver`, a non-exported manifest receiver.
  It requires the exact saved connection ID that raised the approval (never
  falling back to another saved host), loads that connection's Keystore key, and
  calls the signed permission-reply route. **Always** first posts a confirmation
  notification (**Confirm always** / **Cancel**); only Confirm always sends
  `decision=always, confirm=true`. On success it cancels the notification(s) and
  posts a generic decision confirmation. If the connection was removed, the
  host is offline, or the reply fails, no other host is contacted and the
  approval stays pending/resolved on the host.
- Completed/failure notifications open the session chat; connection-loss
  notifications open the app. Opening the app clears stale local notifications.
- Notification text is generic; session titles, command/resource text, source
  code and file contents are never placed in notifications.
- Process-death guarantees are documented in [NOTIFICATIONS.md](NOTIFICATIONS.md):
  there is no push/FCM relay, and after Android kills the process no alerts are
  generated until the app is reopened and reconnects.

### Permissions and multiple computers

- Android manifest permissions: `INTERNET`, `ACCESS_NETWORK_STATE`, `CAMERA`,
  `POST_NOTIFICATIONS`, `RECORD_AUDIO`, optional camera hardware feature.
- Saved connections and drafts use encrypted storage. If the platform Keystore
  or encrypted preferences are unavailable, Settings shows an encryption warning
  and prompt drafts are not persisted (never written to the plaintext fallback);
  connection metadata is flagged as unencrypted until repaired.
- Multiple computers can be saved; one is active at a time. Switching active
  connection clears the previous host's cached project/chat/approval state and
  reconnects using that connection's Keystore key and server fingerprint; a
  monotonically checked connect attempt cannot commit a stale host after a
  switch. Each connection has its own device identity and drafts are keyed by
  connection.

---

## 10. Host companion internals

### Code layout (`overlay/packages/cli/src/remote/`)

| File | Role |
| --- | --- |
| `server.ts` | Public `/v1` HTTP listener, authenticated routing, project/session route handlers, SSE proxy/filtering, rate limiters, request/response validation, admin API server |
| `service.ts` | Detached companion lifecycle: start/stop, admin client calls, status, doctor checks, tunnel client wiring |
| `store.ts` | Config, device records, offers/pending state, state paths, permissions, default scopes |
| `auth.ts` | Request-signature verification, canonical strings, nonce and timestamp checks, pairing proofs |
| `capabilities.ts` | Scope → capability mapping and route capability matrix |
| `tunnel.ts` | OpenTunnel route attachment targeting only the companion port |
| `upstream.ts` | Engine discovery, version gate, process/health checks |
| `upstream-api.ts` | Authenticated loopback HTTP client for the engine |
| `pairing-page.ts` | TUI `/pair` local browser page (QR, copy buttons, connection test, countdown) |

The CLI command spec and text handlers live in
`overlay/packages/cli/src/commands/ocx.ts` and
`overlay/packages/cli/src/commands/handlers/ocx/remote.ts`.

### Startup sequence

1. Load/create config (`config.json`) and devices (`devices.json`) with `0600`
   handling.
2. Discover the engine's service registration and run the compatibility gate
   (`/api/info` must report minor `2.4`; tested exactly `2.4.3`).
3. Derive the listener address: explicit `host`/`port`, `auto` (Tailscale →
   private LAN → loopback), or loopback.
4. Start the public listener; start the loopback admin listener with a fresh
   bearer token stored in `runtime.json`.
5. If tunnel mode is enabled with consent, start the OpenTunnel client route to
   `127.0.0.1:<companion-port>` and record the public URL.
6. Write runtime state so `ocx remote status`, `doctor`, and admin CLI calls can
   find and control the companion.

### Public request pipeline

For every request to the public listener:

1. Content-length cap (2 MiB) and JSON-object shape checks for JSON POSTs
   (64 KiB cap for pairing bodies).
2. Unauthenticated exceptions: `GET /v1/health`, `POST /v1/pair`,
   `GET /v1/pair/:id?token=…`. Pairing is refused (403 `pairing_disabled`) when
   disabled; pending requests are memory-only and terminal status is delivered
   once.
3. For signed routes, pre-auth gate before the body is read: parse signed
   headers, validate timestamp/nonce/signature shapes with the ±120s window and
   companion-start guard (`before-start` rejects pre-restart timestamps), load
   the active device record. Missing/malformed/unknown envelopes consume the
   per-address flood ceiling and fail with 401.
4. Rate limits (60-second in-memory windows, reset on restart):
   - pairing body gate: 1200/address/min;
   - pairing code attempts: 5/code-hash/min;
   - pairing status polls: 120/pairing-ID/min;
   - signed requests: 1200/device/min (checked before body read);
   - malformed/unauthorized signed envelopes: 1200/address/min;
   - pair-offer creation: 20/min via admin caller.
5. After body read, verify the request signature and nonce cache; compute
   effective scopes = device grant ∩ host policy scopes.
6. Resolve the route, check scope and capability requirements, resolve project
   and session from the host, and forward a constructed upstream request with
   Basic auth to the loopback engine API.
7. Convert upstream errors into stable remote error codes (`not_found`,
   `rate_limited`, `forbidden`, `unauthorized`, `upstream`, etc.) without
   leaking host secrets; redact sensitive fields before logging.

### Event relay details

- `GET /v1/projects/:id/events` authenticates like other routes (sessions scope)
  and opens an upstream SSE connection to the engine.
- The companion emits `event: hello` with protocol/project/timestamp, a SSE
  `retry: 3000` hint, and heartbeats every 20 seconds.
- Each upstream frame is parsed as an event object. `session.created` and
  `session.deleted` update the per-connection session set before forwarding.
  Approval-related event types are dropped for devices lacking the `approvals`
  scope. Location is checked against the project's canonical root and worktree
  roots; session-scoped events are also admitted when their `sessionID` is in
  the project's session set. `server.connected` is mapped to a companion
  `connected` event.
- No upstream event replay or buffering is attempted; reconnect is the recovery
  mechanism. Per-device stream slots are reserved synchronously before awaits
  (cap 4); each stream closes at the device's `expiresAt`, on device revocation,
  on companion stop, and when an admin config reload changes policy/allowlist so
  clients reconnect under current scopes. Approval-bearing events re-check the
  current effective approvals scope at dispatch.
- Concurrent event stream count is bounded (`Too many concurrent event streams`
  with code `rate_limited`) so one device cannot exhaust host resources.

### State and log files on the host

Under `~/.local/state/ocx/remote/`:

| File | Contents |
| --- | --- |
| `config.json` | Mode, host, port, pairing TTL, tunnel settings and consent time, policy scopes, allowed projects, device TTL, filesystem mode, terminal flag |
| `devices.json` | Device records; live revoke/rename refuses offline edits when a live companion admin endpoint is unresponsive |
| `runtime.json` | Reused for admin calls; `stop` signals a PID only after admin-token verification (stale PID reuse is not killed) |
| `devices.json` | Device records: id, name, platform, public key, scopes, timestamps, expiry, revocation |
| `server-key.pem` | Companion ECDSA P-256 identity private key (`0600`) |
| `runtime.json` | Companion runtime state: pid, port, admin token (`0600`) for loopback CLI/admin calls |
| `pairing-qr.svg` | Latest pairing offer QR (overwritten per offer, owner-only) |
| `pairing-qr.html` | TUI pairing browser page |
| `../log/remote.jsonl` | Redacted remote audit events with 5 MiB rotation (`ocx remote logs`) |

The engine service registration for this standalone layout is discovered from
the OCX state directory (for example `~/.local/state/ocx/service-ocx.json`),
never parsed from untrusted input.

### Admin API

A separate Bun server bound to loopback only, authenticated with a 256-bit
bearer token stored in `runtime.json`. It handles pairing offer creation,
pending listing, approve/reject, device rename, single revoke, revoke-all,
config updates, and shutdown. It is not part of the public `/v1` surface and is
never a tunnel target.

---

## 11. The `/v1` API surface

Protocol version: `1`. Base path `/v1`. JSON except SSE and file previews.
Full request/response details and validation rules are in
[API_COMPATIBILITY.md](API_COMPATIBILITY.md); `docs/remote/protocol-v1.json`
provides the machine-readable sketch.

### Transport and auth summary

- `GET /v1/health` — unauthenticated minimal identity (name, version, protocol,
  pairing-enabled flag).
- `POST /v1/pair` — code + device public key + metadata; returns pairing ID,
  poll token, signed server proof.
- `GET /v1/pair/:id?token=…` — one-use poll; pending, rejected, or approved with
  device ID/scopes/proof.
- Everything else requires the signed `x-ocx-*` headers.
- Admin routes live on the separate loopback listener.

### Route groups

| Group | Routes (summary) | Scope |
| --- | --- | --- |
| Identity | `GET /v1/me`, `GET /v1/diagnostics` | `projects` |
| Projects | `GET /v1/projects`, `GET /v1/projects/:id`, `GET /v1/projects/:id/worktrees` | `projects` |
| Sessions | list/create sessions, get session, messages, fork, agents, models, event stream | `sessions` |
| Chat | `POST …/prompt`, `POST …/interrupt` | `chat` |
| Commands | `GET …/commands`, `POST …/command` | `commands` |
| Files | `GET …/files?path=`, `GET …/file?path=`; host roots/files/file and folder create when host mode is on | `files` |
| Diffs | `GET …/git/status`, `GET …/git/diff?mode=`, `GET …/sessions/:sid/diff` | `diff` |
| Approvals | project approvals, session permissions list/reply, forms list/reply/cancel | `approvals` |
| Config | `POST …/agent`, `POST …/model` | `models` |

Project IDs and session IDs are validated and resolved server-side; message and
permission IDs are opaque to the companion. Prompt requests enforce length and
message-ID format and reject attachments/mentions. Permission decisions are
`once`, `always` (with `confirm: true`) or `reject`.

### Error shape

Errors are JSON objects with a stable code and message, for example
`{"error":"…","code":"forbidden"}` or the typed `_tag`/`message` shape used for
upstream protocol errors such as `InvalidCursorError`. HTTP status semantics:
`400` validation, `401` auth/expiry/replay, `403` scope/capability,
`404` unknown route or resource, `409` conflict/duplicate pairing, `413` body
too large, `429` rate limit, `502` upstream/protocol failure. Non-public
routes do not reveal whether a project exists before auth succeeds.

---

## 12. Device management, policy, and operations

### CLI commands

```text
ocx remote status [--json]
ocx remote start [--host <private-address>] [--json]
ocx remote stop [--json]
ocx remote pair [--remote] [--host <private-address>] [--yes] [--json]
ocx remote devices [--json]
ocx remote devices rename <device-id> <name> [--json]
ocx remote devices revoke <device-id> [--yes] [--json]
ocx remote devices revoke-all [--yes] [--json]
ocx remote logs [--limit <n>] [--json]
ocx remote doctor [--json]
ocx remote config [--set key=value ...] [--yes] [--json]
```

### TUI pairing helpers

| Command | Purpose |
| --- | --- |
| `/pair` | Create offer, write/open the local browser page (QR, copy code/link, connection test, countdown) |
| `/pair pending` | List device requests waiting for approval |
| `/pair approve` | Approve a pending device request |

### Config keys

`ocx remote config --set` supports:

| Key | Values | Notes |
| --- | --- | --- |
| `mode` | `private`, `tunnel`, `disabled` | Tunnel requires consent or `--yes` |
| `host` | address / `auto` | Loopback default; `0.0.0.0` warns |
| `port` | TCP port | Default `47831` |
| `pairing-ttl` | 60–900 seconds | Default 300 |
| `device-ttl` | 1–3650 days | Default 90 |
| `pairing` | `on`, `off` | `off` stops issuing new codes; existing devices keep working |
| `scopes` | comma list | Policy ceiling; default `projects,sessions,chat,files,diff,models` |
| `allow-project` | project ID | Can be repeated; restricts visible projects |
| `clear-projects` | — | Removes project allowlist (all engine-visible projects) |
| `tunnel` | on/off | Explicit consent required |
| `filesystem` | `project`, `host` | Host mode requires `--yes`; expands file access to all roots except protected companion/engine credential state |

`config.json` also stores tunnel route/consent timestamps, `pairingEnabled`, the
`terminal` flag (reserved/rejected), and policy lists.

### Device record lifecycle

A device record contains: `id` (`dev_…`), `name`, `platform`, `publicKey`
(SPKI base64), `scopes`, `createdAt`, `lastSeenAt`, `expiresAt`, `revokedAt`.
No private key and no bearer token are stored on the host.

- **Active**: not revoked and not expired.
- **Expired**: after `policy.deviceTtlDays`; requests fail auth.
- **Revoked**: public key rejected immediately; audit event recorded.
- **Re-pair**: creates a new device with a new key; revoke the old record
  separately.
- **Rename**: updates the label only, not identity.

### Emergency procedures

| Situation | Action |
| --- | --- |
| Lost or stolen phone | `ocx remote devices revoke <id>` immediately; if host credentials may also be exposed, rotate the engine password and restart the service/companion; re-pair trusted phones |
| Suspect host compromise | Rotate engine password; treat provider keys and local files as exposed; replace `server-key.pem` only with the understanding that all saved devices must re-pair |
| Remote access not needed | `ocx remote stop` closes listeners and disables remote mode; use `config --set pairing=off` to stop new pairings while existing devices remain |
| Pairing window must be closed | `ocx remote config --set pairing=off` |
| Device missing approvals | Add `approvals` to policy scopes (and re-pair or re-grant device scope as required) only for a trusted phone — approval scope can authorize host tool execution |
| Audit review | `ocx remote logs --limit N`; host audit JSONL is redacted for codes, tokens, signatures, passwords |

### Audit and diagnostics

- `ocx remote logs` tails `~/.local/state/ocx/log/remote.jsonl`, including
  pairing, approval, rejection, revocation, permission replies, form replies,
  and lifecycle events. Sensitive keys are redacted.
- `ocx remote doctor` checks the engine service, companion runtime, pairing
  endpoint reachability, pairing TTL, private route candidate, bind mode, tunnel
  consent, and device store.
- `ocx remote status` reports running state, mode, address/tunnel, upstream
  version, device count, pending pairings, and fingerprint.
- Android Settings → Diagnostics mirrors connection and protocol facts on the
  phone for support.

---

## 13. Security model and trust boundaries

This is a design/implementation summary; the full threat matrix is in
[SECURITY_MODEL.md](SECURITY_MODEL.md). Independent audit remains an open gate.

### Assets

- Engine server password and any provider credentials held by it.
- Source code, file contents, Git data, shell execution, and session
  transcripts on the host.
- Device private keys on Android and public device identities on the host.
- Pairing codes, admin token, access policy, and audit records.
- Confidentiality and integrity of prompts, tool calls, approvals, and output.

### Trust boundaries

```text
Owner ── terminal ──> companion admin API (loopback, bearer token)
Owner ── QR ────────> Android
Android ── signed requests ──> public companion API
companion ── Basic auth ──> loopback engine server
OpenTunnel relay ── blind TLS bytes ──> companion public listener
```

The companion is the security boundary. It is the only component with the engine
password. Android never receives that password, an upstream session cookie, or a
long-lived bearer token.

### Cryptographic details

| Mechanism | Construction |
| --- | --- |
| Server identity | ECDSA P-256 key in `server-key.pem` (`0600`); SPKI DER base64 fingerprint in QR |
| Pairing proof | `SHA256withECDSA` over `OCX-PAIR1\n<code>\n<deviceID>\n<devicePublicKey>\n<timestamp>` |
| Device identity | Android Keystore EC P-256, non-exportable, sign-only |
| Request signature | `SHA256withECDSA` over `OCX1\n<METHOD>\n<path?query>\n<timestamp>\n<nonce>\n<sha256(body)>` |
| Freshness | Timestamps ±120 s; nonce cache 240 s |
| Randomness | `node:crypto.randomBytes` for codes/tokens/routes/device IDs; Android Keystore for keys |
| Transport | CA-validated TLS terminated in the companion for tunnel mode; WireGuard/Tailscale encryption for private routes; plain HTTP on LAN is unencrypted |

No custom cipher, key exchange, or tunnel protocol is implemented.

### Threat summary

| Threat | Implemented defense | Residual risk |
| --- | --- | --- |
| Stolen phone | Non-exportable Keystore key; server-side immediate revocation; record expiry | No biometric gate yet; unlocked phone can use the app |
| Malicious network / hostile Wi-Fi | TLS in tunnel mode with system CA validation; private-only address validation; signed requests prevent tampering/replay | Plain LAN HTTP is observable; no app-level response signing |
| Intercepted pairing code | 60-bit single-use code, 5-minute TTL, rate limit, explicit desktop approval, device key bound before approval | Shoulder-surfing before approval |
| Replayed pairing request | Code marked used before pending creation; one-use poll token; no credential to a second request | Pending entries remain visible until resolved |
| Stolen session token | No bearer session token on Android; short freshness; nonce replay protection | A compromised unlocked phone with the key can sign |
| Malicious remote client | Every route authenticated + scoped + capability-checked; admin loopback-only; unknown routes 404 | A device granted `commands`/host files is high trust by design |
| Unauthorized project access | Host-side project/session resolution; allowlist; relative-path realpath confinement | Empty allowlist exposes every engine-visible project |
| Unauthorized shell execution | `commands` scope is explicit non-default; requires `command.execute` + `shell.exec`; templates can shell-interpolate | High-trust grant; no per-command approval |
| Unauthorized file write/delete | Files read/preview only; folder creation only in host mode; `DELETE` requires separate non-default `delete` scope and no remote deletion route is exposed | Host mode exposes all user-readable files; treat as trusted |
| Path traversal | Relative-only inputs, `..` rejection, realpath containment, host basename validation | Host mode is intentionally broad; symlink/mount changes need retesting |
| Brute force / floods | 60-bit single-use codes; per-code 5/min, per-pairing poll 120/min, per-device signed 1200/min checked pre-body, malformed-envelope address 1200/min; 64 KiB pair body cap; 2 MiB body cap; slot-reserved stream cap; pairing disabled invalidates offers/pending | Limiters reset on restart; tunnel hides client IPs so pre-body address gates are shared on loopback; restart timestamp guard blocks pre-restart replay |
| Server impersonation | QR pins server public key; pairing proof binds code/device ID/device key/timestamp | Manual pairing without fingerprint is TOFU |
| Tunnel provider compromise | Blind relay; no plaintext or private key at relay; only companion port exposed | Metadata, availability, provider compromise risks |
| Token leakage in logs | Codes/tokens/signatures/passwords redacted; no password in argv | Debug instrumentation could still capture bodies |
| Malicious QR | Strict `ocx://pair?v=1`, address validation, fingerprint/key consistency, code checks; proof fails unless attacker key matches QR | Phishing attempt only; cannot complete proof |
| Compromised update | Separate APK signing and host release signature; no APK auto-update | Project-local release key lacks external identity audit |
| Cross-project leakage | Event filtering by location roots and session set; config reload closes streams; expiry timers; Android isolates cross-session permission/form events and binds notifications to originating connection/session | In-memory session set may miss until reconnect; app reloads REST |
| Notification leakage | Generic approval/decision text (no session title, action/resource, source code or file content); private visibility; non-exported receiver; immutable PendingIntents; exact connection-ID match; two-step Always confirmation; stale notifications cleared; validated deep-link IDs; no FCM | Existence reveals attention needed; local delivery stops when Android kills the process ([NOTIFICATIONS.md](NOTIFICATIONS.md)) |
| Admin API exposure | Separate loopback-only server; 256-bit bearer token in `0600` runtime file; tunnel targets public port only | Local same-user malware can read the token |
| Emergency shutdown / device revocation | `stop` closes listeners/streams, expires pending pairings, disables remote mode, signals PID only after admin-token verification; live revoke removes key and closes streams; offline device edits refused when live companion unresponsive | No remote push wipe of Android local key; stop unverified sends no signal |

### What is not claimed

- No end-to-end encryption beyond TLS terminated in the companion or an encrypted
  private WireGuard/Tailscale route. The companion sees plaintext by design.
- No hardware attestation, Play Integrity, biometric gate, or secure display.
- An independent internal reviewer pass is recorded in
  `REMOTE_SECURITY_AUDIT.md`, but there is no third-party external audit of
  cryptography, authorization, the OpenTunnel operator, the project-local
  release key, or every transitive dependency.
- No protection against a compromised host, a compromised engine server, or a
  malicious tool the user explicitly approves.
- No public terminal, file-content-write, Git-mutation, or attachment surface.
- Host-wide file visibility is not a confidentiality boundary when
  `filesystem=host` is enabled.
- No formal proof of absence of defects; tests and fuzzing are not exhaustive.

---

## 14. Build, release, and verification

### Version alignment

- Repository release: OCX `1.0.0`
- Engine: `v2.4.3` (compatibility gate minor `2.4`)
- Android app: `dev.ocx.remote`, versionName `1.0.0`, versionCode 4
- Release APK: `artifacts/ocx-remote-1.0.0.apk`

### Building the host binary

```bash
bun install
bun run build                # builds artifacts/ocx-<platform>-<arch>/bin/ocx[.exe]
```

The build script applies the OCX overlay and patches to the pinned upstream
tree, runs the single-binary build, and emits per-target artifacts plus the
update manifest. `bun run check` runs the repository integrity gates
(`verify:separation`, `verify:repo`, `verify:imports`, `verify:patches`,
`verify:identity`). Remote companion unit tests:

```bash
bun test overlay/packages/cli/test/remote*.test.ts
```

### Building the Android APK

Requirements: JDK 21, Android SDK with build-tools 35.0.0, Gradle 8.9 (a local
toolchain works; see [ANDROID_BUILD.md](ANDROID_BUILD.md) for exact paths).

```bash
cd remote/android
./gradlew :app:testDebugUnitTest :app:assembleRelease \
  -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease
```

The release APK lands at
`remote/android/app/build/outputs/apk/release/app-release.apk`. Copy it to
`artifacts/ocx-remote-1.0.0.apk` when cutting a release.

Verification performed for the current candidate:

- Unit tests (`:app:testDebugUnitTest`) pass, including parser tests for
  approvals and subagent tool metadata, chat stop UI, busy-state model tests,
  pairing API/proof, protocol and interrupt tests.
- Release APK is v2-signed with the project release key and installs as an
  in-place update over prior builds with the same signature.
- `apksigner verify --verbose artifacts/ocx-remote-1.0.0.apk` reports
  `Verified using v2 scheme (APK Signature Scheme v2): true`.
- Host build succeeds and `ocx remote doctor` reports all checks `ok` after
  deploying the new binary and restarting engine service + companion.

### Install and update on the phone

- Install the APK manually or via `adb install -r`. Updates with the same signing
  key install in place; saved connections and device identity survive.
- There is no APK auto-update channel. The host release signature and APK
  signature are separate trust mechanisms.
- Pairing survives app updates and reboots; the QR is not needed again unless
  the connection is removed, the host identity key changes, or the device is
  revoked.

### Release gates still open

- Physical-device UX validation on representative Android hardware.
- A genuinely different-network cellular test through the tunnel.
- Human-corpus voice/UX evaluation where applicable.
- Independent security review / external audit.
- Current status is internal validation ready, not production ready.

---

## 15. Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| "The companion has no reachable address" | Companion bound to loopback | Use `ocx remote start --host <tailscale-ip>` and pair with the same `--host`, or `ocx remote pair --remote` |
| "Pairing code is invalid or expired" | Code single-use or older than TTL; clock skew | Generate a new `ocx remote pair`; check both clocks (±120 s signature window) |
| "The computer identity changed" | Saved fingerprint differs from host (e.g. new `server-key.pem`) | Remove the saved connection, verify host fingerprint, pair again; treat unexpected changes as suspicious |
| Phone scans but desktop shows nothing | QR contains loopback/unreachable address, or companion not running | Check `ocx remote doctor` and `ocx remote logs`; pair with `--remote` or a reachable `--host` |
| Scanner stays on camera | Invalid/expired QR, non-`ocx://pair` link, disallowed HTTP range, decode error | Read the message below the frame; the analyzer re-arms after ~1.5 s; switch to manual entry |
| Pairing approval button missing | Non-interactive terminal or request already resolved/expired | Re-run interactively or use `--yes`; in the TUI run `/pair pending` then `/pair approve` |
| Phone cannot open QR address | Not on same LAN/tailnet, AP isolation, firewall | Confirm same network, allow the OCX binary through the firewall, default TCP `47831`, run `ocx remote doctor`; if address is loopback, re-pair with `--remote`/`--host` |
| "Computer unreachable" | Companion/tunnel/host offline or sleeping | Run `ocx remote status`, `doctor`, `logs`; verify `ocx service status`; check tunnel, proxy, sleep/firewall; admin port is loopback-only |
| Tunnel fails | Proxy environment, provider/certificate issue | Check `ocx remote logs`; the companion keeps its loopback listener; fix provider/proxy and restart |
| Tunnel works but Android TLS fails | Device/corporate CA missing | Use the system trust store; install corporate CA via device owner if applicable; never disable validation |
| `Device request rate limit exceeded` | Companion request budget consumed | Current limits: 1200 signed requests/device/minute checked before body reads, 1200 malformed-request failures/address/minute, 5 pairing attempts/code/minute, 120 pairing polls/pairing-ID/minute, 1200 pairing bodies/address/minute. Wait for the 60s window to reset; check for a misbehaving client; counters reset on companion restart. Details: [CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md) |
| Approval decisions fail or nothing happens | Device lacks `approvals` scope; host policy excludes it; app has no chat open (older builds) | Ensure policy scopes include `approvals` and re-pair so the device gets it; current builds reply from home/notifications without an open chat. Permission decisions are `once`/`always` with confirm/`reject` |
| Approval disappears | Resolved on the desktop/another device or expired | Refresh the chat; notifications never approve anything by themselves |
| Notifications do not arrive in background | `POST_NOTIFICATIONS` denied; category toggle off; Android killed the process; no FCM | Grant the permission (prompt on first launch or Settings), enable the notification categories, keep the app alive; delivery resumes while the process lives. After process death no alert is generated until reopen; pending approvals reappear in Needs attention. See [NOTIFICATIONS.md](NOTIFICATIONS.md) |
| Needs attention opens an empty or wrong session | Older builds guessed the first project when the approval's project was unknown | Refresh Home; current builds resolve the project from the approval or loaded session lists, and rows remain actionable inline |
| Products list empty or chat truncated | Older builds fetched oldest 150 messages ascending; long transcripts appeared cut off | Current builds load the latest 200 newest-first and page backwards with **Load earlier**; refresh the chat |
| Project screen crashes on open | Older builds called an unguarded worktree request | Current builds guard list calls; update to the latest APK |
| Sessions missing in a project | Mostly child/subagent sessions were filtered out; low limits | Current builds include child sessions (marked `SUB` when idle) and follow the host list |
| Subagent work not visible | Older builds hid child sessions and didn't link task tools | Current builds label `task` cards `Subagent · …` and offer **Open subagent session** when metadata includes the child session ID |
| Prompt status is Unknown | Network/lost response after send | Do not blindly resend; refresh the session and check whether the message appears; duplicate client message IDs cannot enqueue twice |
| Session running but no live text | SSE stream disconnected | Wait for reconnect/reload or pull refresh; REST projection is authoritative |
| Lost phone | — | `ocx remote devices revoke <id>` immediately; rotate engine password if host may be suspect; re-pair. If the admin endpoint is unresponsive, wait/retry or stop the companion first (offline device edits are refused while a live companion is unresponsive). See [COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md) |
| No terminal screen | Terminal proxy is not exposed in this release | Use the desktop terminal; terminal scope is reserved |
| File writes/Git mutations unavailable | Deliberately not exposed | Chat-driven agent edits still run on the host under engine permission rules and appear in session diff |
| App shows offline after long idle | Android backgrounded/killed stream; host asleep | Open the app; foreground loop reconnects (8 s offline retry). Host must be awake and online |
| `ocx remote doctor` shows engine not discoverable | Engine service not running or state registration missing | Run `ocx service start` (or `ocx service status`); ensure startup entry runs `ocx serve --service` |

---

## 16. Limitations and non-goals

Deliberately not exposed in protocol v1 / this release:

- **Remote terminal / PTY proxy** — reserved scope and data model; host terminal
  remains local.
- **File content writes and deletion** — files are read/preview only; host mode
  can create an empty folder. Chat-driven agent edits still execute on the host
  under the engine's permission system and are visible in the session diff.
- **Git mutations and worktree creation/removal** — status/diff reads only.
- **Attachment uploads and agent mentions** — rejected in v1 rather than passed
  through without a validation path.
- **Push notifications / FCM relay** — notifications are local to the Android
  process; Android may kill the process, and no cloud push service is used.
- **Automatic prompt resend after an ambiguous network result** — duplicates are
  prevented by client message ID; resend is always explicit.
- **Remote device administration from Android** — pairing approval, rename,
  revoke, and policy changes stay on the host CLI/admin API.
- **Multiple simultaneously active computers** — multiple saved connections are
  supported, one active at a time.
- **Cross-network control guarantee** — a genuinely different-network cellular
  validation and physical-device UX review remain release gates; do not treat
  the current candidate as production-ready for those paths.
- **Cloud continuation** — execution is host-bound. If the PC is powered off,
  sleeping, offline, or logged out, no agent or tool runs; the app shows offline
  and reconnects when the host and route return. OCX Remote does not promise
  cloud continuation for a local engine session.
- **End-to-end encryption beyond the transport** — the companion is the TLS
  endpoint in tunnel mode and sees plaintext by design; private LAN HTTP is
  unencrypted unless wrapped by WireGuard/Tailscale.
- **Host attestation / biometric gate / secure display** — not implemented.
- **APK auto-update** — updates are manual; the project-local release key has no
  external identity audit.

Known operational constraints worth remembering:

- The companion and engine must both be running for anything to work; the app
  cannot wake a stopped host.
- Companion rate limit state and pending pairings are in-memory and reset on
  restart; devices persist in `devices.json`.
- SSE is volatile; the app's recovery is always a REST reload.
- Host filesystem mode (`filesystem=host`) gives any device with the `files`
  scope read access to everything the host user can read and folder creation on
  mounted disks. Enable only for fully trusted phones.
- `approvals` and `commands` are opt-in scopes for a reason: approval can
  authorize host tool execution, and command templates can shell-interpolate.
- `ocx remote start`/`serve` background process and tunnel need to survive
  logout/reboot; on this project's Windows host a login startup entry runs the
  detached companion, and the QR is only needed once per paired device.

---

## 17. Source map

### Host companion (`overlay/packages/cli/src/remote/`)

| File | Responsibility |
| --- | --- |
| `server.ts` | Public `/v1` HTTP surface, auth pipeline, scope/capability enforcement, project/session handlers, SSE proxy, rate limiters, validation, admin listener |
| `service.ts` | Detached lifecycle, admin client, status/doctor, tunnel wiring |
| `store.ts` | Config and device registry schemas, defaults (`DEFAULT_SCOPES`), state paths, normalization/validation |
| `auth.ts` | Canonical signing strings, request-signature verification, pairing proofs, nonce/timestamp checks |
| `capabilities.ts` | `CAPABILITIES`, scope→capability map, route capability matrix |
| `tunnel.ts` | OpenTunnel client route management |
| `upstream.ts` | Engine discovery, version gate, health/status |
| `upstream-api.ts` | Loopback engine HTTP client with Basic auth |
| `pairing-page.ts` | TUI pairing browser page (QR, copy, test, countdown) |

CLI command spec and handlers:
`overlay/packages/cli/src/commands/ocx.ts`,
`overlay/packages/cli/src/commands/handlers/ocx/remote.ts`.

### Android app (`remote/android/app/src/main/java/dev/ocx/remote/`)

| Path | Responsibility |
| --- | --- |
| `MainActivity.kt` | Edge-to-edge host activity, deep links from notification extras, one-time `POST_NOTIFICATIONS` request, foreground visibility flag |
| `OcxRemoteApp.kt` | Application container wiring store, keystore, notifications, repository |
| `OcxViewModel.kt` | StateFlow bridge to UI, commands, chat/prompt/approval/form actions, foreground refresh loop (30 s online / 8 s retry) |
| `data/Models.kt` | DTOs, serialization, `ChatEntry`, `ToolPart`, `Approval`, chat message parser, tool parser (`childSessionId`), approval parser, busy-state logic |
| `data/RemoteApi.kt` | Signed HTTP client, request signing interceptor, all `/v1` route calls, SSE client, URL validation |
| `data/RequestSigning.kt` | Canonical signing string helper |
| `data/SecureStore.kt` | Encrypted saved connections/preferences, `AndroidDeviceKeyStore` Keystore P-256 create/load/sign |
| `data/RemoteRepository.kt` | Connection lifecycle, project/home loading with throttles, session open/refresh, latest-200 desc paging + earlier history cursor, SSE handling/events/reconnect, chat updates, approvals/forms, notifications hooks, files/diffs/commands |
| `data/NotificationCenter.kt` | Notification channels, permission check, per-category gating, approval action buttons, decision confirmation, deep-link extras |
| `data/ApprovalActionReceiver.kt` | Broadcast receiver for notification **Allow once / Always / Reject**: replies with saved connection + Keystore key, cancels notification, posts confirmation |
| `data/PairingProof.kt` | Server proof format and verification |
| `ui/navigation/OcxApp.kt` | Onboarding vs console decision, bottom navigation, NavHost with all routes, deep-link chat navigation |
| `ui/screens/HomeScreen.kt` | Host hero card, connection strip, Needs attention with inline approvals, recent sessions, projects, activity row, session rows (`RUN/OK/ERR/SUB/IDLE`) |
| `ui/screens/ProjectsScreen.kt` | Projects list, project detail (pills, worktrees, search, new session dialog, guarded calls), session rows |
| `ui/screens/SessionsScreen.kt` | Cross-project session index |
| `ui/screens/ActivityScreen.kt` | In-app activity feed |
| `ui/screens/ChatScreen.kt` | Transcript, Markdown, reasoning, tool cards (`Subagent · …`, open child session), approval/form cards, slash commands, voice launcher, load earlier, composer, agent/model sheets, diff/files links |
| `ui/screens/FilesScreen.kt` | Project file browser/preview |
| `ui/screens/HostFilesScreen.kt` | Host filesystem browser, folder creation, new session here |
| `ui/screens/DiffScreen.kt` | Working-tree and session diffs |
| `ui/screens/SettingsScreen.kt` | Computers, device info, theme, notifications permission/toggles, diagnostics, about, remove |
| `ui/screens/OnboardingScreen.kt` | First-run add-computer entry |
| `ui/screens/PairingFlowScreen.kt` | QR scanner + manual entry + test connection + pairing stages |
| `ui/screens/QrScanner.kt` | Camera analyzer with validation feedback and re-arm delay |
| `ui/components/Components.kt` | Shared Material 3 components: cards, rows, pills, terminal fields, buttons, empty/error/loading states, top bar |
| `ui/components/Markdown.kt`, `DiffView.kt` | Markdown renderer and diff renderer |
| `ui/theme/Theme.kt` | Tonal light/dark color system, typography, Geist fonts |
| `app/src/test/java/dev/ocx/remote/` | Unit tests (parsers, busy state, stop UI, pairing API/proof, protocol, interrupt) |

### Docs, artifacts, and tooling

| Path | Purpose |
| --- | --- |
| `docs/remote/README.md` | Remote overview and quick start |
| `docs/remote/REMOTE_ARCHITECTURE.md` | Architecture detail |
| `docs/remote/END_TO_END_GUIDE.md` | This guide |
| `docs/remote/PAIRING.md` | Pairing reference |
| `docs/remote/SECURITY_MODEL.md` | Full threat matrix and crypto |
| `docs/remote/NETWORK_SETUP.md` | Private vs tunnel setup |
| `docs/remote/DEVICE_MANAGEMENT.md` | CLI/device/policy operations |
| `docs/remote/API_COMPATIBILITY.md` | Route and validation reference |
| `docs/remote/PROTOCOL_LIFECYCLE.md` | Protocol lifecycle notes |
| `docs/remote/TROUBLESHOOTING.md` | Troubleshooting reference |
| `docs/remote/ANDROID_BUILD.md` | Android toolchain/build details |
| `docs/remote/RELEASE.md` | Remote release notes |
| `docs/remote/protocol-v1.json` | Machine-readable protocol sketch |
| `docs/remote/screenshots/` | Robolectric-rendered Compose screens |
| `artifacts/ocx-remote-1.0.0.apk` | Signed release APK |
| `remote/android/` | Android Gradle project and bundled Geist fonts/license |
| `scripts/` | Host build/verify/packaging scripts; `bun run build`, `bun run check` |

---

## 18. Glossary

| Term | Meaning |
| --- | --- |
| **Companion** | Host-side `ocx remote serve` process that authorizes, filters, and relays phone requests to the loopback engine |
| **Engine** | The pinned OCX/upstream server (tested `2.4.3`) that actually executes sessions, agents, tools, and hosts project state |
| **Admin API** | Separate loopback-only listener with bearer token used by the CLI/TUI to manage pairing, devices, config, and shutdown |
| **Public listener** | The companion's `/v1` listener reachable by paired phones through the tunnel or private route |
| **Pairing offer** | Single-use code + URL + fingerprint bundle displayed as QR/link |
| **Pairing proof** | ECDSA signature verified by the phone that binds code, approved device ID, device public key, and timestamp |
| **Device record** | Host-side entry containing a phone's public key, scopes, metadata, expiry, and revocation state |
| **Scope** | Coarse route authorization group (projects, sessions, chat, files, diff, approvals, models, commands, delete, terminal) |
| **Capability** | Fine-grained action check derived from scopes and applied per route/method (e.g. `fs.read`, `shell.exec`, `approval.decide`) |
| **Effective scopes** | Intersection of a device's granted scopes and the host policy scopes |
| **Signed request** | HTTP request carrying `x-ocx-*` headers with ECDSA signature over method, path, timestamp, nonce, and body hash |
| **Nonce** | Random per-request value cached server-side to reject replays |
| **SSE** | Server-Sent Events stream used for live chat/tool/approval updates; volatile with no durable replay |
| **Cursor paging** | Opaque engine token encoding order/direction for fetching older or newer message pages; `order` must be omitted when a cursor is present |
| **Subagent session** | Child session spawned by a `task` tool; visible in session lists and linked from its tool card |
| **Approval** | Pending engine permission request the phone can answer once, always (with confirmation), or reject |
| **Host mode** | Explicit opt-in host filesystem browsing (`filesystem=host`) broader than project-confined file access |
| **Tunnel** | Maintained OpenTunnel blind TLS route attached to the companion port for cross-network access |
| **Keystore** | Android hardware-backed/isolated key storage holding the non-exportable ECDSA device key |
| **TOFU** | Trust-on-first-use: manual pairing without an independent fingerprint pins the server key returned during pairing |

---

## 19. Related documents

- [README](README.md) — remote overview and screenshots
- [Remote architecture](REMOTE_ARCHITECTURE.md) — components, boundaries, and upstream mapping
- [Security model](SECURITY_MODEL.md) — full threat matrix, crypto details, deployment requirements
- [Sensitive scopes assessment](SENSITIVE_SCOPES.md) — `approvals`, `commands`, `filesystem=host`
- [Pairing](PAIRING.md) — QR format, approval flow, manual fallback
- [Network setup](NETWORK_SETUP.md) — private network vs tunnel setup
- [Connectivity testing and recovery](CONNECTIVITY_TESTING.md) — poor networks, restarts, rate limits
- [Notifications and delivery guarantees](NOTIFICATIONS.md) — process-death behavior and actions
- [Compatibility, upgrades, and de-registration](COMPATIBILITY_AND_UPGRADES.md) — version gates and safe upgrades
- [Physical validation record](PHYSICAL_VALIDATION.md) — owner real-Android/cellular/voice validation
- [Device management](DEVICE_MANAGEMENT.md) — CLI, policy, revocation, rotation, audit
- [API compatibility](API_COMPATIBILITY.md) — routes, validation, event stream, v1 exclusions
- [Protocol lifecycle](PROTOCOL_LIFECYCLE.md) — lifecycle notes
- [Troubleshooting](TROUBLESHOOTING.md) — symptom-first recovery
- [Android build](ANDROID_BUILD.md) — toolchain and build instructions
- [Release](RELEASE.md) — remote release notes and boundaries
- [Protocol v1 sketch](protocol-v1.json) — machine-readable surface summary
