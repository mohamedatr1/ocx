# OCX Security Acceptance

Date: 2026-12-16  
Release: OCX `1.0.0` / OCX Remote `1.0.0` / engine `2.4.3`  
Verdict: **PRODUCTION SECURITY ACCEPTANCE — within documented supported scope**

## Implemented and verified for 1.0.0

- `Authorizer` final-boundary capability rules (deny > ask > allow, default
  deny); untrusted model/repo/tool/remote text cannot grant approvals.
- Prompt-injection fixtures for repo/tool/remote content; explicit approval
  boundary is the enforced authority (complete taint model not claimed).
- Canonical path containment, traversal, symlink/junction, UNC/device-path and
  hardlink-path tests; pre-open recheck. Remote expands this with sensitive-name
  filtering on both relative and canonical realpath targets, 2 MiB pre-checked
  bounded raw read, and host credential-state path denylist.
- `safeFetch` URL/credential/host/all-addresses/redirect validation; default
  direct path pins the validated address to the socket via Node HTTP(S) lookup
  preserving Host/SNI; private/loopback/link-local/metadata blocked;
  IPv4/IPv6/mapped coverage; proxy environments fail closed.
- Secret redaction in egress/audit/verification/remote logs; secret scanning
  reports rule/location/fingerprint, never raw secret values.
- Remote security hardening: signed ECDSA P-256 device keys, single-use 60-bit
  pairing codes, per-code attempt/poll budgets, pairing-disable invalidation,
  one-time terminal poll result, pre-body envelope/device gates, per-device
  signed budgets, malformed-envelope address flood ceiling, restart timestamp
  guard (`before-start`), nonce cache, SSE expiry/policy-reload closure and
  synchronous slot reservation, config reload failure reporting, live
  unresponsive companion offline-edit refusal, admin-token-verified stop, local
  notification guarantees and two-step Always confirmation, generic text,
  exact-connection receiver routing, deep-link identifier validation, Android
  strict IPv4 cleartext policy, encrypted-storage fail-closed drafts + warning,
  malformed host JSON/SSE parser robustness, cross-session event isolation and
  connection-switch generation guard.
- Independent internal isolated-reviewer pass over companion/protocol and
  Android completed; 13 + 12 findings fixed with regression coverage
  (`REMOTE_SECURITY_AUDIT.md`). Owner physical Android/cellular/real-voice
  validation passed (`docs/remote/PHYSICAL_VALIDATION.md`).
- OCX/OpenCode runtime isolation: separate engine roots, sessions,
  `service-ocx.json`, service port; smoke-tested.
- Destructive tool-capable agents require explicit `--approve-destructive`.
- Crash-safe index activation with lock, previous generation and SIGKILL tests.
- License classification/notices and proprietary SDK exclusion from OCX bundles
  (patch 0030).

## Scope boundaries / residual risks (documented, not hidden)

1. **No OS-level sandbox** for arbitrary untrusted child processes; Windows
   high-risk execution fails closed where no verified backend exists;
   production scope is trusted local workflows + explicit approvals.
2. **Filesystem TOCTOU/hardlink-origin** boundaries are mitigated (canonical/
   realpath, O_NOFOLLOW where available, post-mkdir recheck) but not a kernel
   handle-relative guarantee.
3. **No complete prompt-injection taint tracking**; explicit approvals and
   capability policy remain the authority.
4. **No third-party external security review**; independent internal reviewer
   pass and owner validation are recorded.
5. **Proxy-aware pinning** is fail-closed (proxies rejected); direct pinned
   egress tested.
6. **Remote plain-LAN HTTP transport** is unencrypted and responses unsigned;
   prefer Tailscale/WireGuard or the TLS tunnel. Tunnel provider sees metadata
   and can deny availability; shared loopback hides client IP for pre-body
   address gates (provider-level DoS residual).
7. **Host filesystem mode / sensitive scopes** remain broad owner-authorized
   trust grants even with denylist/warnings (`docs/remote/SENSITIVE_SCOPES.md`).
8. **Release signing** is project-local with documented custody/rotation;
   third-party/public-CA identity is not claimed. GitHub signing secrets are
   configured and the signed six-target [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) is published.
9. **Android unlocked-phone risk**: no biometric gate or screenshot blocking;
   server-side revoke/expiry limit exposure.
10. **Hosted CI for the exact public commit** passed ([main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153), [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780)); local gates pass and workflows are published.

## Acceptance decision

Authorized for production within the documented trusted-local + owner Android
scope. No silent waiver of the boundaries above; external enterprise
certification (third-party audit, OS sandbox, formal multilingual corpus, legal
opinion, public-CA signing) requires separate work.
