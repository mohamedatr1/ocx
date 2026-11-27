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

**The phone scans but the desktop shows no request**  
Check `ocx remote logs` and that the QR address opens `/v1/health` from the
phone. A loopback address is not reachable from a phone. Use
`ocx remote pair --remote` (or `--host <tailscale-or-lan-address>`) so the QR
contains a reachable address. The app now keeps the scanner open and displays
the parse/validation error instead of silently ignoring the scan.

**The scanner stays on the camera view**  
The app now shows the reason below the frame: an expired/used code, a
non-`ocx://pair` QR, an HTTP address outside the allowed private ranges, or a
camera decode error. You can switch to manual entry from that message. The
legacy OpenCode `/auth/connect/...` link is not an OCX Remote pairing code; run
`ocx remote pair` and scan the QR it prints. If the host printed a loopback
address, the phone cannot connect; pair again with `--remote`.

**Pairing approval button is missing**  
The code must still be valid and the device request pending. The CLI prompts
only in an interactive terminal; pass `--yes` for automation or run
`ocx remote pair` interactively. In the TUI, `/pair` creates and displays the
address/code/QR without blocking; after the phone scans it, run
`/pair pending` and `/pair approve`.

## Connectivity

**“Computer unreachable”**  
- `ocx remote status`
- `ocx remote doctor`
- `ocx remote logs`
- verify the OpenCode service: `ocx service status`
- verify Tailscale/WireGuard reachability or tunnel status
- check host sleep/firewall and proxy settings
- the companion's admin port is loopback-only; do not try to reach it remotely

**Tunnel fails**  
The companion remains on loopback. Check `ocx remote logs`; proxy environments
must be visible to the background service. The pinned OpenCode tunnel service
uses `@opentunnel/client`; provider or certificate availability can fail
independently of OCX.

**Tunnel works but Android TLS fails**  
Android uses the system CA store. Do not install a trust-all certificate.
Corporate TLS inspection needs the corporate CA installed by the device owner.

## Session and sync

**Messages are missing after a reconnect**  
The event feed is volatile. The app reloads REST state; pull the sync button in
the chat header or reopen the session. It never invents missing messages.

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
executed by OpenCode on the host under its permission system, and are visible in
the session diff.

**Notifications do not arrive in the background**  
Notifications are local to the Android process. Android may kill the process
overnight. No FCM/push relay is used. Open the app to refresh; notification
delivery resumes while the process is alive.
