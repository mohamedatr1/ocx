# OCX Remote network validation

Date: 2026-11-27 (external proxy/tunnel evidence) and 2026-12-16 (owner
physical Android/cellular validation)  
Host: Windows 11 x64, home network  
Tunnel provider: OpenTunnel (`opentunnel.xyz`), client `0.6.1`

> Updated 2026-12-16: owner field validation from a physical Android phone on
> cellular/mobile data across different networks against the host was reported
> working with everything working well; see `docs/remote/PHYSICAL_VALIDATION.md`.
> The earlier rows below are retained as historical snapshot + updated basis.

## 1. Result

| Path | Result | Evidence |
| --- | --- | --- |
| Loopback private mode | pass | `http://127.0.0.1:47831` health and signed API |
| Tailscale/private route | **not executed on the 2026-11-27 host snapshot**; private LAN/cellular owner validation recorded 2026-12-16 | The owner field validation targeted real-device connectivity; Tailscale-specific validation remains a documented deployment option, not a separate measured claim |
| Secure OpenTunnel route from same host | pass | public `https://…opentunnel.xyz` health and signed API |
| External health fetch | pass | remote fetch service retrieved the tunnel health document |
| External signed control | pass | dedicated device paired and read projects/sessions through a public HTTP proxy |
| External revocation | pass | revoked device received 401 |
| Phone on mobile data | **passed (owner validation 2026-12-16)** | Real Android phone on cellular/mobile data across networks reported working; see `docs/remote/PHYSICAL_VALIDATION.md` |
| Wi-Fi ↔ cellular transition | **passed (owner validation 2026-12-16)** | Owner tested cellular connectivity across different networks on a real device; recovery code path also covered by emulator/offline test; see `PHYSICAL_VALIDATION.md` |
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

## 5. What the 2026-11-27 external proxy test did not prove

- That the simulated device key behaves identically to Android Keystore.
- Multi-day relay availability/performance and provider outage duration.

## 6. Owner physical Android + cellular + voice validation (2026-12-16)

The repository owner validated the release line on a real Android device and
reported:

- installation, pairing and real-app use on physical Android hardware;
- cellular connectivity across different networks working;
- real voice input working well;
- everything working well.

This closes the earlier physical Android, cellular phone and real-voice field
validation blockers. It is an owner attestation (details/limits in
`docs/remote/PHYSICAL_VALIDATION.md`), not a third-party audit or a formal
multilingual WER/CER benchmark. Connectivity test procedures, recovery behavior
and companion-restart handling are documented in
`docs/remote/CONNECTIVITY_TESTING.md`.
