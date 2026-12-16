# OCX Remote — Connectivity Testing and Poor-Network Recovery

This document is the test protocol and recovery runbook for poor networks,
frequent disconnects, route outages, and companion restarts. It also records
the evaluated rate-limit parameters and the pairing/restart state machine.

## 1. Connectivity modes and expected paths

| Mode | Host bind | Phone route | Transport protection | Notes |
| --- | --- | --- | --- | --- |
| Loopback | `127.0.0.1` | Unreachable from a phone unless forwarded on the host | Local only | Useful for CLI/health checks and tests, never for phone access |
| Private LAN | Private address / `auto` | Same LAN (`10/8`, `172.16/12`, `192.168/16`, link-local, `.local`/`.lan`) | **None at HTTP layer** — use only a trusted network unless wrapped by VPN | Phone enforces private-address/HTTPS policy |
| Tailscale/WireGuard | Detected CGNAT or explicit `--host` | Same tailnet (`100.64/10`) | WireGuard peer encryption | Preferred private route |
| OpenTunnel | Loopback listener + outbound tunnel client | Public `https://<route>.opentunnel.xyz` | CA-validated TLS terminating in the companion | For cross-network/cellular use; provider is a blind relay and operational dependency |

For setup steps see [NETWORK_SETUP.md](NETWORK_SETUP.md). Health from the host:
`ocx remote doctor --json` (shows every candidate address, bind mode, pairing
endpoint reachability, tunnel consent, device store).

## 2. Test matrix

Execute on a physical phone for release validation; record pass/fail and time
to recover. The owner validation record for physical Android, cellular and real
voice is [PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md).

| ID | Scenario | Steps | Expected behavior | Recovery |
| --- | --- | --- | --- | --- |
| C1 | Host unreachable at launch | Stop companion, open app | App shows offline/connecting state; no invented data; local draft retained | Start `ocx remote start`; retry/foreground loop reconnects |
| C2 | Companion restart while app open | With app foreground on a chat, restart companion (`ocx remote stop` then `ocx remote start`, or kill/restart service) | Event stream closes; app sets syncing, retries with backoff (1s→2s→4s→8s→15s cap); after 3 failed session probes status becomes Degraded; on reachability it reloads session/messages/approvals/forms and resumes SSE, status Online. Draft and already-sent prompt are not resent. A signed request captured before restart is rejected after restart because its timestamp predates the new companion start instant. | Re-enable route if needed (stop+start returns private mode; for tunnel use `config --set tunnel=on --yes` or `pair --remote`); devices persist so no re-pairing is required. If a phone clock is behind, allow a brief transient rejection until its timestamp catches up with the restart instant. |
| C3 | Pending pairing across companion restart | Create offer, submit from phone (pending), restart companion | Pending offers/requests live in memory and are gone; admin pending is empty; phone poll receives HTTP 404 `pairing_expired` with "expired or the companion restarted" message; host does not create a device | Create a new code and scan again |
| C4 | Approved device across restart | Approve device, restart companion, use signed request | Device record persists; signed request with fresh timestamp/nonce succeeds; revoked/expired stay rejected | None; if server key changed, re-pair |
| C5 | Wi-Fi ↔ cellular handoff | Start a live chat on Wi-Fi, disable Wi-Fi so phone moves to cellular (tunnel route) | SSE disconnect is treated as transient (`syncing` indicator); app reconnects, reloads REST state, no duplicate prompt; UI returns Online | Wait for reconnect; if switched routes, open/refresh chat |
| C6 | Airplane mode / no route | Toggle airplane mode or stop tunnel | Requests fail; app stays Offline/Degraded; no automatic prompt resend after an ambiguous send; explicit refresh remains authoritative | Restore network/tunnel; retry connection |
| C7 | Poor latency / packet loss | Use network throttling or weak signal; perform project list, chat open, prompt | Requests may be slower; SSE heartbeats every 20s and reconnect logic recover; stale event gaps are healed by REST reload on reconnect | Wait; pull Refresh; reopen chat if stream remains degraded |
| C8 | Tunnel outage | Stop tunnel/provider while local companion remains | Phone cannot reach public URL; host loopback listener stays up; `ocx remote logs` records tunnel failure; log reports unreachable | Restore provider/proxy; restart companion or tunnel route; prefer private/Tailscale if available |
| C9 | Host sleep/off | Sleep/power off host while app open | App shows offline; execution stops (host-bound) | Wake/start host, verify `ocx service status` + `ocx remote doctor`; app reconnects |
| C10 | Clock skew | Set phone/host clocks >2 minutes apart | Signed requests fail 401 (timestamp window ±120s) | Correct device/host clock |
| C11 | Rate-limited burst | Repeatedly poll above the request budget | Companion returns 429 with `Device request rate limit exceeded` / flood message; legitimate traffic recovers after the 60s window | Reduce polling/clients; windows reset in memory on companion restart (no state loss to devices) |
| C12 | Recorded event stream closure on revoke | Revoke device while a chat stream is active | Active SSE streams close immediately server-side; next request 401 | Re-pair if access should return |
| C13 | Notification while app process dead | Swipe app away; trigger host approval | No local notification (process dead); reopening reloads pending approval into Needs attention | See [NOTIFICATIONS.md](NOTIFICATIONS.md) |
| C14 | Voice input with network loss | Dictate a prompt, send while offline | Dictation uses phone recognizer locally; send fails offline with error surfaced; no silent duplicate | Retry when online; review transcript in composer |

## 3. Rate-limit evaluation (current implementation)

Companion limiters use a 60-second sliding window, in-memory, keyed as follows:

| Limiter | Default | Key | Rationale |
| --- | --- | --- | --- |
| Pairing body gate (`pairLimiter`) | 1200/min | Client address | Pre-body ceiling for `POST /v1/pair`; pairing bodies are capped at 64 KiB. A shared tunnel egress still shares this high ceiling, so it is a resource gate rather than a 5/min lock. |
| Pairing code attempts (`pairCodeLimiter`) | 5/min | SHA-256 of normalized code | Per-code budget: invalid random codes cannot lock out a legitimate offer. The 60-bit single-use code already makes guessing infeasible. |
| Pairing status polls (`pairPollLimiter`) | 120/min | Pairing ID | Per-pairing budget; a 1 Hz phone poll uses 60/min and invalid random IDs do not consume the valid pairing's budget. |
| Signed request (`requestLimiter`) | 1200/min | Device ID | Checked before reading the request body (after header/envelope/device lookup) and again counted per authenticated device; Android foreground loop refreshes every 30s, chat event reloads are ≥1s apart, home loads have a 10s floor. |
| Unauthorized envelope flood (`floodLimiter`) | 1200/min | Client address | Applies before body reads to missing headers, malformed timestamp/nonce/signature shapes, unknown/revoked/expired device IDs, and signature failures after body read; valid signed devices do not consume it. |
| Pair-offer creation (`pairSubmitLimiter`) | 20/min | Admin caller key | Bounds pairing-offer creation via the loopback admin API (admin token required). |

Other structural bounds: pending pairings cap `16`; max concurrent event
streams `4` per device (slot reserved synchronously before awaits); SSE buffer
cap `1 MiB`; request body cap `2 MiB` (`64 KiB` for pairing bodies); project
file preview cap `2 MiB` enforced before any upstream read with a bounded raw
read; prompt cap `100,000` chars; catalog cache TTL 60s.

**Policy reload and stream lifetime:** `POST /v1/admin/config/reload` updates
in-memory policy, closes all open SSE streams so clients reconnect and
re-evaluate scopes/allowlists, and clears offers/expires pending requests when
pairing is disabled. Per-stream expiry closes a stream at the device's
`expiresAt`. Device revocation closes streams immediately. `Pairing
disabled` blocks `POST /v1/pair` and admin approval, and invalidates outstanding
offers; the public poll route returns `pairing_expired` for forgotten pending
state. Terminal pairing status is delivered once; the poll token/request entry
is invalidated after an approved/rejected/expired result is returned.

**Config reload errors:** `ocx remote config --set ...` fails loudly if a live
companion cannot be reloaded (or is alive but unreachable on its admin
endpoint) instead of claiming the new policy is active. Restart the companion
to apply the saved policy.

**Restart behavior:** limiter counters and the nonce cache are in-memory and
reset on restart. Devices, revocations, scopes, expiry and the server identity
key persist (`devices.json`, `config.json`, `server-key.pem`). To prevent
pre-restart signed-request replay while the nonce cache is empty, the companion
rejects requests whose signed timestamp predates its own start instant
(`before-start`); legitimate phones retry with a fresh timestamp (a phone clock
behind by N seconds may be briefly rejected for up to N seconds after restart,
within the ±120s skew allowance). This makes the in-memory nonce cache safe
across restarts for captured pre-restart requests. Pending pairings/offers are
intentionally not persisted and the phone receives `pairing_expired`.

**Revocation while the companion is unresponsive:** `ocx remote devices revoke`
/ `rename`/`revoke-all` refuse to edit `devices.json` offline when a live
companion PID exists but its admin endpoint does not answer. Wait/retry or stop
the companion first; only a dead/no-runtime companion allows offline device-file
edits. `ocx remote stop` signals a PID only after the admin token proves it is
the companion; a stale runtime file with a reused PID is not killed.

**Tuning guidance:** if supporting many concurrent phones over one tunnel
egress, raise the per-device `requestLimiter` only after measuring client
polling; keep the pairing poll budget at least 60/min per simultaneous pairing
poll. The in-memory limiter prunes idle keys instead of clearing all counters
when the key map exceeds 10,000 entries. OpenTunnel does not forward client
identities to the companion, so the pre-body address ceilings remain shared for
tunnel clients (provider-level resource exhaustion is a residual risk).

## 4. Recovery runbook

### Phone cannot reach host

1. Find the URL mode: `ocx remote status`.
2. On the host: `ocx remote doctor`; check bind mode, private route candidates,
   live pairing endpoint reachability, tunnel consent, engine service.
3. Verify phone network: same LAN/tailnet, AP isolation off, or cellular via
   tunnel; confirm host firewall allows the companion port (default 47831) on
   private networks.
4. If tunnel mode: check `ocx remote logs` for tunnel errors and proxy settings;
   the companion keeps its loopback listener.
5. If host was stopped then started: remember `stop` disables the tunnel; run
   `ocx remote config --set tunnel=on --yes` (or `pair --remote`) and start
   again, or bind a reachable private `--host`.

### App shows offline/degraded

- Foreground loop: while online it refreshes lists every 30s; when not online
  it retries `connect()` every 8s only while the app is foregrounded and a
  connection exists.
- Chat stream: on close/failure it sets `syncing` and retries with exponential
  backoff (1s, 2s, 4s, 8s, 15s cap). Three failed session probes set status
  `Degraded`; once `client.session` succeeds it calls `refreshSession` (reloads
  authoritative session, messages, permissions, forms, catalogs) and reopens
  SSE.
- On reconnect, no prompt is auto-resent. A duplicate prompt with the same
  client message ID is answered as accepted without enqueueing twice; if the
  send result is ambiguous, refresh and check the transcript.
- Drafts persist locally across navigation/process death and are restored when
  reopening the chat.

### Companion crash/restart

- Active SSE streams close; admin token/runtime port change in `runtime.json`;
  stale runtime records are cleared on next start.
- Devices persist; pending pairings/offers are dropped with the clear
  `pairing_expired` message on poll; phone should create a new code.
- Phone reconnects after the companion is listening again; no re-pairing needed
  unless the host identity key changed or the device was revoked/expired.

### Frequent disconnects / mobile networks

- Prefer the tunnel route for cellular; keep the host awake and online.
- If the phone switches Wi-Fi/cellular, expect an SSE reconnect and REST reload;
  the UI may briefly show syncing/degraded while probes fail. Active chat stays
  usable after state reload.
- Avoid blind prompt resends during failures; use Refresh and verify the
  transcript.
- Local notifications stop if Android kills the app process; see
  [NOTIFICATIONS.md](NOTIFICATIONS.md).

### Diagnose artifacts

```bash
ocx remote status --json
ocx remote doctor --json
ocx remote logs --limit 100
ocx remote devices --json
```

`reports/` and `docs/remote/` do not contain live secrets; `runtime.json` and
audit logs are redacted for tokens, signatures and passwords.
