# Pairing

Pairing establishes a device-bound key, not a password login.

## Host

```text
ocx remote start                 # private/loopback or detected Tailscale address
ocx remote pair                  # QR + short code, waits for approval
ocx remote pair --remote         # enable the secure tunnel after explicit consent
ocx remote pair --host 100.x.y.z # explicit private-network address
ocx remote pair --yes            # approve the next device non-interactively
```

`ocx remote pair` prints the reachable address, a 12-character code, expiry and
the host fingerprint. It writes a high-contrast SVG QR at
`~/.local/state/ocx/remote/pairing-qr.svg`.

The CLI also prints the complete `ocx://pair?...` link so it can be copied into
manual entry. In the TUI, `/pair` writes a local pairing page at
`~/.local/state/ocx/remote/pairing-qr.html` and opens it in the default browser.
The page renders the QR at a fixed square size, so terminal width, font cell
geometry and dialog clipping cannot corrupt it. It includes copy-code and
copy-link buttons, a host connection test and an expiry countdown. After the
phone scans, run `/pair pending` and `/pair approve` to complete approval. If
the browser does not open, open the printed page path manually.

If no private route exists, the interactive command offers to enable the secure
tunnel (otherwise use `--remote`). Scan from **OCX Remote → Add computer → Scan QR**.
Then approve the device on the computer.

## QR contents

```text
ocx://pair?v=1&u=<base-url>&c=<code>&f=<fingerprint>[&s=<server-public-key>]
```

- `v` — protocol version. Unknown versions are rejected.
- `u` — companion base URL. Must be HTTPS, loopback, a private LAN address
  (`10/8`, `172.16/12`, `192.168/16`, link-local), or a Tailscale
  `100.64.0.0/10` address.
- `c` — 60-bit single-use pairing code, five-minute TTL.
- `f` — SHA-256 fingerprint of the companion's ECDSA P-256 identity.
- `s` — optional companion SPKI DER public key, base64. The TUI omits it to keep
  the QR compact; the Android app verifies the fingerprint and retrieves the
  public key in the pairing response.

The QR never contains the engine password, provider keys, admin token, device
private key, or a long-lived bearer credential.

## Android flow

1. Generate a non-exportable ECDSA P-256 key in Android Keystore.
2. POST `/v1/pair` with the code, device name, platform, app version and public
   key.
3. Receive `pairingId`, a one-use poll token and a signed server proof.
4. Show “Approve this phone” while polling. Pairing status polling is limited to
   120 requests per pairing ID/minute; a 1 Hz poll stays well inside that budget
   and invalid random IDs cannot consume a valid pairing's budget. Pairing code
   submission is limited to 5 attempts per code hash/minute. Pending requests live
   in host memory: if the companion restarts before the phone collects approval,
   the poll returns `pairing_expired` ("expired or the companion restarted") and
   the host shows no pending request — generate a new code and scan again.
   Approved device records persist across restarts.
5. Terminal status is delivered once. After the approved device record is
   returned (or a rejected/expired status is reported), the poll token and
   pending row are consumed; later polls return `pairing_expired`.
5. After approval, verify the server proof with the public key from the QR:
   `OCX-PAIR1\n<code>\n<deviceID>\n<devicePublicKey>\n<timestamp>`.
6. Save the device ID, scopes, host URL, fingerprint and server key. The
   private key remains in Keystore. Before submitting a code, the manual screen
   can test `/v1/health` and show the host name, OCX version, latency and
   pairing state.
7. Every request is signed over its method, path+query, timestamp, nonce and
   body SHA-256. The server rejects stale/replayed requests.

## Approval and rejection

The desktop shows the requesting device name, platform, source address and
application version. When the host policy grants sensitive scopes (`approvals`,
`commands`, `delete`) or enables `filesystem=host`, the pairing flow prints an
explicit warning and repeats it in the interactive approval prompt; the granted
scopes are recorded in the approval output and audit event. Approval creates a
`DeviceRecord`; rejection creates no credential. Sensitive scopes remain opt-in
and are described in [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).

- A code can be used once.
- A pending request expires with the code.
- `--yes` skips the local confirmation but still requires a valid code and a
  scannable QR/address.
- No pairing is accepted without an explicit device key.

## Manual fallback

Manual pairing accepts the address and short code; the fingerprint field is
optional. Without a fingerprint this is trust-on-first-use: the app verifies
the server's self-consistent identity proof and pins the returned fingerprint,
but has no independent fingerprint to compare. Use the QR whenever possible.
The host address is still restricted to HTTPS, private LAN/Tailscale, or
loopback. If a scan is rejected, the camera keeps running and re-arms after
about 1.5 seconds so you can scan a freshly generated code.

## Revocation and rotation

```text
ocx remote devices                       # list with IDs, status, expiry
ocx remote devices revoke <device-id>    # immediate server-side revocation
ocx remote stop                          # close listeners; no new requests
ocx remote start                         # re-enable; existing devices remain
```

Rotating the engine server password invalidates the companion's upstream
Basic credentials; restart the companion after updating the service password.
Device key rotation is performed by pairing again; the old device should be
revoked.

## Expiry

- Pairing can be disabled entirely with `ocx remote config --set pairing=off`.
  While disabled, public `POST /v1/pair` returns 403 `pairing_disabled`, admin
  approval is refused, outstanding offers are cleared and pending requests
  expire on the config reload, and pending lists are hidden. Existing approved
  devices remain usable until revoked or stopped.
- Adding `commands` to policy scopes requires `--yes` non-interactively or an
  interactive confirmation; `filesystem=host` already requires explicit
  consent. Existing devices receive newly added scopes only after re-pairing.
- Pairing code: 300 seconds by default (`pairingTtlSeconds`, 60–900).
- Device credential: 90 days by default (`policy.deviceTtlDays`, 1–3650).
- Request timestamp window: ±120 seconds; nonces replay-protected for 240
  seconds.
