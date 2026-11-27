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

In the TUI, `/pair` writes a local pairing page at
`~/.local/state/ocx/remote/pairing-qr.html` and opens it in the default browser.
The page renders the QR at a fixed square size, so terminal width, font cell
geometry and dialog clipping cannot corrupt it. After the phone scans, run
`/pair pending` and `/pair approve` to complete approval. If the browser does
not open, open the printed page path manually.

If no private route exists, the interactive command offers to enable the secure
tunnel (otherwise use `--remote`). Scan from **OCX Remote → Add computer → Scan QR**.
Then approve the device on the computer.

## QR contents

```text
ocx://pair?v=1&u=<base-url>&c=<code>&f=<fingerprint>[&s=<server-public-key>]
```

- `v` — protocol version. Unknown versions are rejected.
- `u` — companion base URL. Must be HTTPS, loopback, or a Tailscale
  `100.64.0.0/10` address.
- `c` — 60-bit single-use pairing code, five-minute TTL.
- `f` — SHA-256 fingerprint of the companion's ECDSA P-256 identity.
- `s` — optional companion SPKI DER public key, base64. The TUI omits it to keep
  the QR compact; the Android app verifies the fingerprint and retrieves the
  public key in the pairing response.

The QR never contains the OpenCode password, provider keys, admin token, device
private key, or a long-lived bearer credential.

## Android flow

1. Generate a non-exportable ECDSA P-256 key in Android Keystore.
2. POST `/v1/pair` with the code, device name, platform, app version and public
   key.
3. Receive `pairingId`, a one-use poll token and a signed server proof.
4. Show “Approve this phone” while polling.
5. After approval, verify the server proof with the public key from the QR:
   `OCX-PAIR1\n<code>\n<deviceID>\n<devicePublicKey>\n<timestamp>`.
6. Save the device ID, scopes, host URL, fingerprint and server key. The
   private key remains in Keystore.
7. Every request is signed over its method, path+query, timestamp, nonce and
   body SHA-256. The server rejects stale/replayed requests.

## Approval and rejection

The desktop shows the requesting device name, platform, source address and
application version. Approval creates a `DeviceRecord`; rejection creates no
credential.

- A code can be used once.
- A pending request expires with the code.
- `--yes` skips the local confirmation but still requires a valid code and a
  scannable QR/address.
- No pairing is accepted without an explicit device key.

## Manual fallback

Manual pairing accepts the address and short code. Because the fingerprint and
server public key are not in the typed code, this is trust-on-first-use: the
app verifies the server's self-consistent identity proof but has no independent
fingerprint to compare. Use the QR whenever possible. The host address is still
restricted to HTTPS/CGNAT/loopback.

## Revocation and rotation

```text
ocx remote devices                       # list with IDs, status, expiry
ocx remote devices revoke <device-id>    # immediate server-side revocation
ocx remote stop                          # close listeners; no new requests
ocx remote start                         # re-enable; existing devices remain
```

Rotating the OpenCode server password invalidates the companion's upstream
Basic credentials; restart the companion after updating the service password.
Device key rotation is performed by pairing again; the old device should be
revoked.

## Expiry

- Pairing can be disabled entirely with `ocx remote config --set pairing=off`;
  existing devices remain usable until revoked or stopped.
- Pairing code: 300 seconds by default (`pairingTtlSeconds`, 60–900).
- Device credential: 90 days by default (`policy.deviceTtlDays`, 1–3650).
- Request timestamp window: ±120 seconds; nonces replay-protected for 240
  seconds.
