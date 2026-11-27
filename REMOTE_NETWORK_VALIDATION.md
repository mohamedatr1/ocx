# OCX Remote network validation

Date: 2026-11-27  
Host: Windows 11 x64, home network  
Tunnel provider: OpenTunnel (`opentunnel.xyz`), client `0.6.1`

## 1. Result

| Path | Result | Evidence |
| --- | --- | --- |
| Loopback private mode | pass | `http://127.0.0.1:47831` health and signed API |
| Tailscale/private route | **not executed** | No Tailscale interface or second device on this host |
| Secure OpenTunnel route from same host | pass | public `https://…opentunnel.xyz` health and signed API |
| External health fetch | pass | remote fetch service retrieved the tunnel health document |
| External signed control | pass | dedicated device paired and read projects/sessions through a public HTTP proxy |
| External revocation | pass | revoked device received 401 |
| Phone on mobile data | **not executed** | No physical Android device / cellular test available |
| Wi-Fi ↔ cellular transition | **not executed** | Requires physical phone |
| Tunnel outage/restart | limited | client reconnect behavior was not fault-injected |

## 2. Tunnel evidence

The companion printed:

```text
OCX Remote listening on http://127.0.0.1:47831
Mode: tunnel (loopback only)
Starting secure OpenTunnel route; this can take a minute...
Remote tunnel: https://ocx-<random>.<tunnel-hostname>.opentunnel.xyz
```

Observed TLS certificate:

```text
subject=CN=<tunnel-hostname>
issuer=C=AT, O=ZeroSSL GmbH, CN=ZeroSSL ECC DV SSL CA 2
notBefore=Nov 26 00:00:00 2026 GMT
notAfter=Feb 24 23:59:59 2027 GMT
```

`GET /v1/health` over the public tunnel returned the expected JSON identity and
`upstream: 2.4.1`. An external fetch service independently retrieved the same
health document over the public internet.

The OpenCode server itself was not a tunnel target. The route target was
`127.0.0.1:<companion-port>`.

## 3. External signed-control test

A dedicated test device was paired through the public tunnel using an external
HTTP proxy (`129.153.97.250:9443`). The device key was ephemeral, local to the
test script, and the device was revoked at the end.

Observed:

```text
pair 200
approved dev_<redacted> projects,sessions,chat,files,diff,approvals,models
projects 200  (20 real projects)
sessions 200
revoke 200
after-revoke 401
```

The proxy is an untrusted test egress path; only the test device and its
revoked credentials were used. No provider key, OpenCode password or long-lived
owner credential was sent through it.

## 4. What this proves

- A companion tunnel can be created without exposing the OpenCode port.
- The public TLS endpoint is reachable from a network path outside the host's
  direct interface, with a valid certificate.
- The signed protocol, pairing flow and revocation work over that external
  path.
- External unauthenticated access is limited to the minimal health route.

## 5. What this does not prove

- That the Android app can pair/control from a phone on mobile data.
- That Tailscale private mode works on the owner's tailnet.
- That a phone survives Wi-Fi/cellular handoff, sleep, process death or battery
  restrictions.
- That a real camera scan and Android Keystore behave identically to the
  simulated test key.
- That the relay remains available or performant over time.

The UI and release docs therefore describe cross-network phone operation as
**implemented but physically unvalidated**, not as a completed acceptance
claim.
