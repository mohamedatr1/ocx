# Network setup

OCX Remote supports two explicitly separate routes. Neither opens a router
port and neither exposes the raw engine server.

## Mode A — private network (Tailscale/WireGuard)

Requirements:

- Tailscale or another maintained WireGuard route installed on the computer and
  phone, both signed into the same tailnet.
- The phone can reach the computer's private address.
- The computer is powered, awake, online and running `ocx service` plus
  `ocx remote`.

```text
ocx remote start --host 100.x.y.z
ocx remote pair --host 100.x.y.z
```

If `--host` is omitted, `host=auto` prefers a detected Tailscale CGNAT address,
then a private LAN address, then loopback. `ocx remote doctor` shows every
candidate so you can choose one with `--host`. Do not use `0.0.0.0` unless you
accept exposing the companion on every interface; the command warns when you
do.

Android accepts plain HTTP for loopback, `10.0.2.2` (emulator), a Tailscale
`100.64.0.0/10` address, a private LAN range (`10/8`, `172.16/12`,
`192.168/16`), link-local, or a `.local`/`.lan` hostname. LAN HTTP is
unencrypted at the network layer: use it only on a network you trust, or prefer
Tailscale or the tunnel. Pairing still verifies the host's ECDSA identity, so a
different machine cannot impersonate the host after you pin it.

Diagnose from the phone by opening the address in a browser or checking
`ocx remote doctor`; a loopback URL is never reachable from a phone.

### Recovery and poor-network testing

For step-by-step connectivity test scenarios (handoff, airplane mode, tunnel
outage, companion restart, clock skew, rate limits) and recovery behavior, see
[CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md). In brief: the app retries
with exponential backoff for the event stream, reloads authoritative REST state
after reconnect, and never auto-resends an ambiguous prompt. `ocx remote stop`
closes listeners and disables the tunnel; starting again returns to private
mode, so re-enable the tunnel with `ocx remote config --set tunnel=on --yes`
(or `ocx remote pair --remote`) if you need cross-network access.

## Mode B — secure tunnel (OpenTunnel)

```text
ocx remote pair --remote
# first time: explicit consent
# automated: --yes
```

The companion binds loopback and asks the maintained OpenTunnel client to
attach one route to `127.0.0.1:<companion-port>`. The public URL is
`https://<random-route>.<tunnel-hostname>`. The engine port is not a tunnel
target.

Provider and trust assumptions:

- Provider: `opentunnel.xyz`; client `@opentunnel/client@0.6.1` (MIT), also used
  by the pinned engine.
- The relay is a blind TLS bridge. TLS terminates in the OCX companion, which
  holds the certificate private key. The relay does not receive HTTP plaintext.
- The relay can observe connection metadata, route label, certificate names,
  source addresses and timing. It could deny service.
- Availability, proxy compatibility and operational cost are provider
  dependencies. The companion logs tunnel failure and keeps the loopback
  listener; it does not silently expose anything else.
- No hosted OCX relay exists in this project.

Android validates the tunnel certificate with the system CA store. It does not
disable TLS verification. The QR pins the companion's application identity in
addition to the TLS hostname.

## Reconnection

- The OpenTunnel client reconnects its bridge with backoff and retains the
  route identity on disk.
- The companion restarts its tunnel route when remote mode is enabled and the
  service starts.
- Android reconnects SSE with backoff and reloads authoritative state.
- Pairing codes and device credentials do not depend on the network changing.
- If the tunnel URL changes, pair again or use manual entry with the new URL.
  Existing saved connections keep the old base URL until edited.

## What is not provided

- No automatic NAT traversal, UPnP, port forwarding or public bind by default.
- No assumption that QR pairing creates network reachability.
- No claim that a sleeping computer is reachable. Wake-on-LAN and OS power
  policy are outside this feature.
- No unauthenticated public endpoint. `/v1/health` exposes only host name,
  protocol version, upstream version, pairing availability and public identity;
  every project/session route requires a signed device request.
