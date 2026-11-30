# OCX Security Acceptance

Date: 2026-11-30  
Verdict: **NOT PRODUCTION SECURITY READY**

## Implemented and tested locally

- Final-boundary `Authorizer`: host-owned capability rules, deny > ask > allow,
  default deny; untrusted model/repo/tool/remote text cannot grant approval.
- Prompt-injection fixtures for repo/tool/remote content.
- Canonical path containment, traversal, symlink/junction, UNC/device-path and
  hardlink-path tests; pre-open recheck.
- `safeFetch` validates URL, credentials, host, all resolved addresses and every
  redirect; default path now **pins the validated address to the socket** with
  Node HTTP(S) `lookup`, preserving Host/SNI (`network-pinned.ts`).
- Private/loopback/link-local/metadata blocking, IPv4/IPv6/mapped addresses.
- Secret redaction in audit and verification reports; secret scanning.
- Remote replay, signature, revocation/expiry, scope and capability tests.
- OCX/OpenCode runtime isolation: separate engine roots, sessions, service file
  and port.
- Destructive tool-capable agents require explicit `--approve-destructive`.
- Crash-safe index activation with lock, previous generation and SIGKILL tests.

## Open high-severity gaps

1. **No OS sandbox** on the tested Windows host; no verified filesystem/network
   isolation for arbitrary child processes. Linux/macOS backends unverified.
2. **Windows TOCTOU/hardlink-origin** boundaries are not race-free; `realpath`
   plus open is not a complete handle-based guarantee.
3. **No complete prompt-injection taint tracking** across every retrieved text
   and every tool action.
4. **No independent security review** and no signed public trust identity.
5. **Proxy-aware pinning is fail-closed**: proxy environments are rejected; direct pinned egress is tested. No proxy/CONNECT support is claimed.
6. **Android/remote production** cannot be claimed: physical/cellular evidence,
   independent audit and rebuilt Android provenance are missing.

## Acceptance decision

No critical/high item above is silently waived. Security acceptance remains
**blocked**. The local trusted-development scope may use explicit approvals and
the tested controls; broader production support is not authorized.
