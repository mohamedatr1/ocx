# OCX Remote implementation report

> Current status (2026-12-16): **OCX 1.0.0 production release within the
> documented supported scope**. This implementation report is retained as the
> 2026-11-27 baseline/R&D record; current artifact hashes, validation evidence
> (owner physical Android/cellular/voice, independent internal security review
> pass) and residual boundaries are in `RELEASE_READINESS.md`,
> `REMOTE_RELEASE_READINESS.md`, `REMOTE_SECURITY_AUDIT.md` and
> `docs/remote/` (end-to-end guide, security model, sensitive scopes,
> notifications, compatibility/upgrades, connectivity).

Date: 2026-11-27  
Host baseline: OCX `1.0.0-rc.1`, OpenCode `2.4.1` (`6f0514052a3c859894ad01bb14cc14dda1e44b96`)  
Android: `dev.ocx.remote` / `1.0.0-rc.1`, native Kotlin + Jetpack Compose  
Protocol: OCX Remote `v1`

## 1. Outcome

A working remote-control ecosystem is implemented end to end:

- An OCX CLI companion with single-use QR pairing, device-bound ECDSA request
  authentication, per-device scopes, project confinement, revocation, audit,
  SSE filtering and emergency shutdown.
- Two network modes: a private Tailscale/WireGuard route and an explicitly
  consented OpenTunnel route that targets only the companion.
- A native Android app with onboarding, QR/manual pairing, project and session
  browsing, live chat, streaming tool cards, permission approvals, agent/model
  switching, file browsing, diffs, activity, settings and local notifications.
- A redesigned OCX visual system using warm graphite, paper-white type and a
  single copper signal colour. No green or purple accents, no neon, no
  decorative gradients, no generic chat bubbles.

The 2026-11-27 snapshot was a release candidate; the 2026-12-16 1.0.0 release
completes owner physical Android/cellular/voice validation, the independent
internal security review pass and the remote hardening/notification/scope/
compatibility/connectivity work. Remaining product boundaries are listed in
`REMOTE_REMAINING_WORK.md`, `docs/remote/` and `docs/remote/COMPATIBILITY_AND_UPGRADES.md`.

## 2. Real upstream reuse

The implementation uses the pinned upstream server rather than building a
competing session engine:

- service registration and Basic authentication;
- `/api/info`, `/api/project`, `/api/worktree`;
- `/api/session` create/list/get/fork/prompt/interrupt/agent/model/diff;
- `/api/session/:id/message` and `/api/session/:id/permission`;
- `/api/fs/list`, `/api/fs/read/*`;
- `/api/vcs/status`, `/api/vcs/diff`;
- `/api/event` SSE;
- `@opentunnel/client` for the blind TLS tunnel.

The companion never gives Android the OpenCode password, a 30-day upstream
session token, or direct network access to the OpenCode server.

Research references (prior art, no code copied):

- OpenCode's own desktop/mobile direction and pinned HTTP API.
- `dzianisv/opencode-mobile` — MIT, Tailscale-oriented Android client.
- `beppe2880/opencode-mobile` — MIT, unofficial Android client.
- OpenRemote — independent remote gateway/client; public material describes
  chat, model switching, shell and approvals. No code or protocol text was
  copied.

## 3. Components

### Desktop companion

Location: `overlay/packages/cli/src/remote/`

| File | Role |
| --- | --- |
| `server.ts` | public `/v1` API, pairing, SSE filtering, scopes, revocation, rate limits |
| `service.ts` | companion lifecycle, admin client, tunnel lifecycle, CLI helpers |
| `store.ts` | remote config, devices, runtime, server identity, logging |
| `auth.ts` | EC P-256 keys, request signatures, nonce cache, pairing proofs |
| `upstream.ts` | service discovery, compatibility gate, authenticated upstream calls |
| `tunnel.ts` | maintained OpenTunnel client wrapper |
| `commands/handlers/ocx/remote.ts` | `ocx remote` commands |

Commands:

```text
ocx remote status
ocx remote start [--host <addr>] [--json]
ocx remote stop [--json]
ocx remote pair [--remote] [--host <addr>] [--yes] [--json]
ocx remote devices [--json]
ocx remote devices revoke <device-id> [--yes] [--json]
ocx remote logs [--limit N] [--json]
ocx remote doctor [--json]
ocx remote config [--json]
```

### Protocol

- Versioned `/v1`, JSON and SSE.
- Device signatures over method, path+query, body hash, timestamp and nonce.
- ±120 second clock window, 240 second nonce cache.
- 60-bit single-use pairing codes with five-minute TTL; 256-bit poll tokens.
- Server identity: ECDSA P-256; QR carries public key and fingerprint; the
  pairing response includes a signed proof binding the code, device ID and
  device public key.
- Per-device scopes: projects, sessions, chat, files, diff, approvals, models.
  Terminal is reserved and not exposed.
- Project/session/path authorization is resolved server-side. Never trusts a
  client directory or arbitrary path.

### Android

Location: `remote/android/`

Implemented screens:

- Onboarding: architecture, security model, pairing entry point.
- Pairing: camera QR scanner, manual address/code fallback, approval waiting,
  proof verification and failure states.
- Home: host identity, connection state, attention queue, recent sessions,
  projects, activity entry.
- Projects: searchable project index, project detail, worktrees, session list,
  new session.
- Sessions: recent sessions across visible projects.
- Chat: transcript, live assistant text, reasoning when exposed, tool cards,
  permission queue, stop/interrupt, prompt delivery states, agent/model sheet,
  files and diff actions.
- Files: directory browsing, line-numbered text preview, binary refusal.
- Diff: working-tree review and session diff review; expandable unified patches.
- Activity: chronological real event timeline for the current app connection.
- Settings: computers, device identity/scopes/expiry, dark/light theme,
  notification categories, diagnostics, app information, local removal.
- Notifications: approval, completion, failure and connection categories;
  generic content, no source code, no FCM.

Android identity and storage:

- ECDSA P-256 private key in Android Keystore, non-exportable.
- EncryptedSharedPreferences for connection metadata and drafts; fallback only
  stores non-secret metadata.
- No provider keys or server password on the device.
- TLS validated by the system trust store for tunnel URLs.
- Cleartext restricted by app policy to loopback / emulator / Tailscale CGNAT.

## 4. Security defaults

- Companion binds loopback by default; `host=auto` only selects a Tailscale
  `100.64/10` address.
- Tunnel requires explicit consent; route targets loopback companion, not the
  OpenCode port.
- Pairing requires desktop approval; scanning alone does not authorize.
- Device revocation is immediate and closes active SSE streams.
- `ocx remote stop` closes public/admin listeners and disables remote mode;
  local OpenCode is untouched.
- Admin API is a separate loopback-only listener with a 256-bit bearer token in
  a 0600 runtime file.
- Path traversal, absolute file paths, unsigned requests, replayed nonces,
  reused codes, stale timestamps and revoked devices are covered by tests.

## 5. Verification

| Check | Result |
| --- | --- |
| Backend auth/config tests | 7 pass |
| Live integration against real pinned OpenCode | 1 pass, 18 assertions |
| Manual private-mode pairing/control | pass |
| External-network tunnel signed control through an HTTP proxy | pass |
| Device revocation over external route | 401 within test |
| Pairing-code reuse | 401 |
| Unsigned request | 401 |
| Replay | 401 on second request |
| Path traversal | 400 |
| Android protocol tests | pass (see test report) |
| Robolectric Compose screenshots | onboarding, home, chat |
| Debug APK | built |
| Release APK/AAB | built and signed; identities in `REMOTE_RELEASE_READINESS.md` |

## 6. What is intentionally absent

- Remote terminal/PTY proxy.
- File writes, Git mutations, worktree create/remove.
- Attachment and agent-mention payloads.
- FCM/push notifications or a hosted notification backend.
- Android-side device administration (revoke all, rotate host credentials).
- Automatic prompt retry after an ambiguous connection loss.
- A second TLS implementation for private HTTP inside Tailscale.

These are not stubs in the UI. The docs and UI state the limitation; the
protocol rejects unsupported payloads.

## 7. Acceptance status

| Criterion | Status |
| --- | --- |
| Real Android device paired with OCX | Not physically executed on this host; app + pairing protocol tested with a real simulated EC device |
| Pairing secure/expiring/single-use | Verified |
| Different-network reachability | Tunnel reached from an external proxy and external health fetch; mobile-data phone not tested |
| No public unauthenticated OpenCode endpoint | Verified by design and route scope |
| Continue existing desktop sessions | Implemented through upstream session IDs; real session lists read |
| Prompts reach actual session | API path implemented; no destructive prompt run in validation |
| Streaming responses/tool activity | Implementation and event filter; live screen not physically observed |
| Permission handling | Implemented and scoped; replies require explicit confirmation |
| Recovery after interruption | REST reload + SSE backoff implemented; limited fault injection tested |
| Revocation immediate | Verified over signed request and external proxy; SSE closure coded |
| Emergency disconnect | Implemented via `ocx remote stop` |
| Polished Android UI | Redesigned in OCX graphite/copper direction; screenshots included |
| No fake data presented as real | Screenshot fixtures are clearly review fixtures; runtime has no demo mode |
| Limitations documented | Yes |

## 8. Files

- Backend: `overlay/packages/cli/src/remote/`,
  `overlay/packages/cli/src/commands/handlers/ocx/remote.ts`,
  `patches/0009-remote-command-registration.patch`.
- Tests: `overlay/packages/cli/test/remote-auth.test.ts`,
  `overlay/packages/cli/test/remote-integration.test.ts`.
- Android: `remote/android/`.
- Docs: `docs/remote/`.
- Screenshots: `docs/remote/screenshots/`.
