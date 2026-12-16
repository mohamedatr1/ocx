# OCX Remote remaining work

Status: **released in OCX 1.0.0** (2026-12-16) within the documented supported
scope. The earlier release blockers are closed; the items below are post-1.0
features, explicit non-goals or residual risks, not pending release gates.

## Closed release blockers

1. **Physical Android validation** — owner field validation on a real Android
   device passed (2026-12-16): install/pair/use, approvals/notifications and
   real voice input reported working. Evidence:
   `docs/remote/PHYSICAL_VALIDATION.md`.
2. **Cross-network cellular validation** — owner tested cellular connectivity
   across different networks on a real device and reported everything working.
   Procedures/recovery: `docs/remote/CONNECTIVITY_TESTING.md`.
3. **Security review** — independent internal reviewer pass over companion,
   protocol, pairing, file paths, rate limits, admin interface and the Android
   client completed; all findings fixed with regression coverage. Recorded in
   `REMOTE_SECURITY_AUDIT.md` (not a third-party external audit).
4. **Release decision & artifacts** — 1.0.0 Android APK rebuilt, v2-signed and
   published as `artifacts/ocx-remote-1.0.0.apk`; host artifact rebuilt from the
   same tree. Hashes and verification are in `REMOTE_RELEASE_READINESS.md`,
   `docs/remote/RELEASE.md` and `RELEASE_READINESS.md`.

## Operational gaps evaluated and documented

- **Notification process death** — local-only notifications; no FCM/push relay.
  Delivery guarantees and stale-notification cleanup are defined in
  `docs/remote/NOTIFICATIONS.md`; Settings surfaces the local-only behavior.
- **Rate limits and pairing across restart** — in-memory 60s windows; pairing
  attempts per code hash (5/min), polls per pairing ID (120/min), signed requests
  per device (1200/min pre-body), malformed-envelope flood per address
  (1200/min). Pending pairings/offers drop on restart with a clear
  `pairing_expired` response; devices persist; pre-restart timestamps are
  rejected (`before-start`) so nonce-cache reset cannot enable replay. See
  `docs/remote/CONNECTIVITY_TESTING.md`.
- **Sensitive scopes** — risk assessment for `approvals`, `commands`,
  `filesystem=host` in `docs/remote/SENSITIVE_SCOPES.md`, with opt-in defaults,
  explicit consent warnings, protected host credential-state deny list, doctor
  checks and audit logging.
- **Compatibility/upgrades/de-registration** — version gate, upgrade/rollback
  rules, pairing disable semantics, device revocation and emergency procedures
  in `docs/remote/COMPATIBILITY_AND_UPGRADES.md`.
- **Connectivity recovery** — poor-network/frequent-disconnect test matrix and
  recovery runbook in `docs/remote/CONNECTIVITY_TESTING.md`.

## Explicit non-goals (not exposed by design)

- Remote terminal / PTY proxy (reserved scope, no route).
- File content writes and deletion (project previews read-only; host mode
  folder creation only; `delete` scope reserved with no route).
- Git mutations and worktree create/remove (status/diff reads only).
- Attachment uploads and agent mentions (rejected in protocol v1).
- FCM/push notifications, cloud agent continuation on a powered-off host, and
  automatic prompt resend after ambiguous network results.
- Remote device administration from Android (host CLI/admin only).
- Multiple simultaneously active computers (multiple saved connections, one
  active; switching clears previous host cache).
- Biometric app lock / screenshot protection / signed HTTP responses beyond TLS
  or encrypted private-route transport.
- OS-level sandbox for arbitrary untrusted child processes; the engine
  permission system is a UX guardrail with explicit approvals, not an OS
  sandbox.
- Third-party external audit, formal human multilingual WER/CER corpus scoring,
  live production vendor certification and public CA code-signing identities.
- Host mode as a confidentiality boundary; even with credential-state deny
  rules, `filesystem=host` is broad owner-authorized access.

## Future engineering backlog (optional, post-1.0)

- Remote terminal and file/Git writes only with a signed ticket/WS proxy,
  capability matrix extension, mutation policy/idempotency and audit.
- Worktree create/remove flows on Android.
- Biometric confirmation for approvals/terminal and `FLAG_SECURE` option.
- Persisted pairing offers if restart-resilient enrollment is desired.
- Formal protocol fuzzing for `/v1` parsing, SSE framing and file previews.
- Long-running tunnel/provider outage fault injection and multi-day soak.
- Real-repository performance/context benchmarks and a scored multilingual
  voice corpus.
- FCM/push with an explicit hosted-metadata privacy decision.
- Independent third-party security/accessibility/license review; public signing
  key custody/rotation beyond the documented project-local process.
