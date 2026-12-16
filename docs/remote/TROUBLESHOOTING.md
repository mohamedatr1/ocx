# Troubleshooting

## Pairing

**“The companion has no reachable address”**  
The host is bound to loopback. Use `ocx remote start --host <tailscale-ip>` and
`ocx remote pair --host <tailscale-ip>`, or `ocx remote pair --remote`.

**“Pairing code is invalid or expired”**  
Codes are single-use and expire in five minutes. Run `ocx remote pair` again.
Check the phone and host clocks; request signatures allow only ±120 seconds.

**“The computer identity changed”**  
The saved fingerprint does not match the host. This is expected after
re-pairing with a new server key, and suspicious otherwise. Remove the saved
connection, verify the host fingerprint, then pair again.

**The phone scanned but approval never appeared / pairing poll now fails**  
Pending pairing offers and requests live in host memory. Restarting the
companion clears them; the phone's poll receives `pairing_expired` ("expired or
the companion restarted") and the desktop shows no pending request. Generate a
fresh code with `ocx remote pair` and scan again. Approved device records are
persisted and do not need re-pairing after a restart.

**The phone scans but the desktop shows no request**  
Check `ocx remote logs` and that the QR address opens `/v1/health` from the
phone. A loopback address is not reachable from a phone. Use
`ocx remote pair --remote` (or `--host <tailscale-or-lan-address>`) so the QR
contains a reachable address. The app now keeps the scanner open and displays
the parse/validation error instead of silently ignoring the scan.

**The scanner stays on the camera view**  
The app shows the reason below the frame and re-arms the analyzer after about
1.5 seconds, so a corrected QR is accepted without closing the scanner. Common
reasons: an expired/used code, a non-`ocx://pair` QR, an HTTP address outside
the allowed private ranges, or a camera decode error. You can switch to manual
entry from that message; the fingerprint is optional there (trust-on-first-use).
The legacy OpenCode `/auth/connect/...` link is not an OCX Remote pairing code;
run `ocx remote pair` and scan the QR it prints. If the host printed a loopback
address, the phone cannot connect; pair again with `--remote` or a reachable
`--host`. The pairing page also offers **Copy pairing link**; paste that into
manual entry and use **Test connection** to confirm the route before entering
the code.

**Pairing approval button is missing**  
The code must still be valid and the device request pending. The CLI prompts
only in an interactive terminal; pass `--yes` for automation or run
`ocx remote pair` interactively. In the TUI, `/pair` creates and displays the
address/code/QR without blocking; after the phone scans it, run
`/pair pending` and `/pair approve`.

## Connectivity

**The phone cannot open the QR address**  
- Confirm both devices are on the same LAN or tailnet; guest Wi-Fi and AP
  isolation block phone-to-computer traffic.
- Allow the OCX binary through the host firewall on the private network. The
  companion listens on TCP `47831` by default (`ocx remote config --set port=...`
  changes it).
- Run `ocx remote doctor`; it prints every candidate address, the bind mode and
  whether the live pairing URL answers on the host.
- If the address is loopback (`127.0.0.1`), re-pair with `--remote` or
  `--host <lan-or-tailscale-address>`.

**“Computer unreachable”**  
- `ocx remote status`
- `ocx remote doctor`
- `ocx remote logs`
- verify the engine service: `ocx service status`
- verify Tailscale/WireGuard reachability or tunnel status
- check host sleep/firewall and proxy settings
- the companion's admin port is loopback-only; do not try to reach it remotely

**"Device request rate limit exceeded" / "Request rate limit exceeded"**  
The companion uses 60-second in-memory windows: signed requests 1200/device/min,
malformed or unauthorized signed envelopes 1200/address/min, pairing code
attempts 5/code-hash/min, pairing status polls 120/ID/min, and pairing bodies
1200/address/min (64 KiB cap). Valid devices do not share the address bucket;
invalid random pairing IDs/codes do not consume a valid pairing's bucket. Wait
for the window to reset or check for a misbehaving client. Counters reset when
the companion restarts. Details:
[CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md).

**Requests fail with 401 right after a companion restart**  
Requests whose signed timestamp predates the current companion start instant are
rejected (`before-start`) so captured pre-restart requests cannot be replayed
while the nonce cache is empty. Retry/refresh; a phone clock behind by N seconds
recovers within N seconds (within the ±120s skew window). Check phone/host clock
if errors persist beyond that.

**Pairing disabled or outstanding QR stops working**  
`ocx remote config --set pairing=off` blocks `POST /v1/pair` with 403
`pairing_disabled`, refuses admin approval, clears outstanding offers and
expires pending requests on config reload, and hides pending lists. Enable with
`--set pairing=on` and create a new offer.

**Config changed but the app still has the old scopes**  
`ocx remote config --set ...` fails loudly if the running companion could not
reload or acknowledge the update; restart the companion to apply saved config.
A successful reload closes active SSE streams so devices reconnect under the new
scopes/allowlist. Existing device records do not gain newly added scopes until
re-paired (narrowing policy applies immediately via effective-scope
intersection). See [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).

**`ocx remote stop` says the companion could not be verified**  
The PID in `runtime.json` did not answer the admin endpoint with the stored
token. No signal was sent (safety against stale PID reuse). Confirm/stop the
process manually, check `ocx remote status`/logs, then retry.

**Revocation/rename refuses to edit devices.json while the companion is running**  
The companion process is alive but its admin endpoint did not answer. Wait/retry
or stop it first; offline device edits are allowed only when no live companion
owns in-memory device state. This prevents the live process from continuing to
authorize a device and overwriting the disk revocation.

**Project file preview says sensitive or too large**  
The sensitive-name check applies to both the requested relative path and the
canonical realpath target (symlink aliases included). Previews are capped at
2 MiB and the cap is enforced before and during the upstream read. Host mode
also denies companion/engine state and credential files (`service*.json`,
`runtime.json`, `server-key.pem`, `devices.json`, OCX state/config directories).

**Tunnel fails**  
The companion remains on loopback. Check `ocx remote logs`; proxy environments
must be visible to the background service. The pinned engine tunnel service
uses `@opentunnel/client`; provider or certificate availability can fail
independently of OCX.

**Tunnel works but Android TLS fails**  
Android uses the system CA store. Do not install a trust-all certificate.
Corporate TLS inspection needs the corporate CA installed by the device owner.

## Session and sync

**Messages are missing after a reconnect**  
The event feed is volatile. The app reloads REST state; pull the sync button in
the chat header or reopen the session. It never invents missing messages.
Long transcripts open at the latest 200 messages (newest first); scroll up and
use **Load earlier** to page older history with the engine cursor. If older
pages appear stuck, refresh the chat and retry — the cursor token carries its
own order and must not be combined with a new `order` parameter.

**Prompt status is Unknown**  
Do not blindly resend. Refresh the session and check whether the message
appears. The client message ID prevents the host from accepting the same prompt
twice; a duplicate returns “accepted” without enqueueing another turn.

**Approval disappeared**  
It may have been resolved on the desktop or expired. Refresh the session. A
notification tap never approves anything.

**Session is running but no live text**  
The stream may be disconnected. The app shows a degraded banner and reloads
authoritative messages after reconnection.

## Security and devices

**Lost phone**  
`ocx remote devices revoke <id>` immediately. If the host is also suspect,
rotate its password and re-pair. Deleting the app is not server-side revocation.

**No terminal screen**  
Terminal proxy is not exposed in this release. Use the desktop terminal; the
remote terminal capability is reserved but disabled by design until a safe
terminal protocol and additional tests exist.

**File writes are not available**  
This release is read-only for files and Git. Chat-driven agent edits are still
executed by the engine on the host under its permission system, and are visible in
the session diff.

**Notifications do not arrive in the background**  
Notifications are local to the Android process and are best-effort while the
process is alive. Grant `POST_NOTIFICATIONS` (prompt on first launch or Settings)
and enable the category toggle. Android may kill the process or the user may
swipe it away; after that **no** notification is generated until the app is
reopened, and no retroactive completion/failure alert is sent. On reopen the app
reloads pending approvals into Needs attention. There is no FCM/push relay.
Full delivery matrix: [NOTIFICATIONS.md](NOTIFICATIONS.md).

**Approval action notification did nothing**  
The action replies once using the saved connection captured on the
notification. If the host is offline, the connection was removed, the device
was revoked/expired, or the approval was already resolved, the reply fails
quietly and the host remains authoritative. The approval stays pending (or
resolved elsewhere) and is shown on the next app refresh. Tapping the
notification body never approves anything itself.

**Config refuses sensitive scopes or host filesystem**  
Adding `commands` to policy scopes requires `--yes` non-interactively or an
interactive confirmation; `filesystem=host` likewise requires explicit consent.
See [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md). Existing devices gain newly
added scopes only after re-pairing.

**Host upgrade / device de-registration questions**  
See [COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md) for version
gates, upgrade/rollback steps, and the full revoke/remove/lost-phone matrix.
