# Security Validation

Status: **PASSED for OCX 1.0.0 within documented supported scope**  
Date: 2026-12-16; pinned engine `2.4.3`; release tree includes OCX Remote 1.0.0  
Threat model: `OCX_THREAT_MODEL.md`, `docs/remote/SECURITY_MODEL.md`,
`docs/remote/SENSITIVE_SCOPES.md`; review findings: `REMOTE_SECURITY_AUDIT.md`.

## Verified controls

| Control | Evidence |
| --- | --- |
| Remote pairing identity/proof | ECDSA P-256 server identity, QR fingerprint/public-key pinning, `OCX-PAIR1` proof binding code/device ID/device key/timestamp; single-use 60-bit codes; per-code attempt and per-pairing poll budgets; terminal result delivered once; pairing-disable invalidation |
| Remote request auth/replay/restart | `OCX1` canonical signing; ±120s window; 240s nonce cache; pre-start timestamp guard (`before-start`); pre-body envelope/device checks; per-device signed budget; malformed-envelope address flood ceiling |
| Remote authorization/policy | Effective scopes = device grant ∩ policy; route + method capability matrix; default scopes exclude approvals/commands/delete/terminal; config reload closes SSE streams; sensitive scope warnings/consent; host credential-state path denylist |
| Remote SSE/notification | Stream cap reserved synchronously; expiry timer; revoke/stop/reload closure; approval scope re-check; generic notification text; non-exported receiver; immutable PendingIntents; exact connection routing; two-step Always confirmation; local-only delivery guarantees |
| Remote file/path safety | Project relative-only realpath containment; sensitive-name check on relative + canonical target; 2 MiB pre-stat + bounded raw read; host mode requires explicit consent and blocks state/credential dirs and files |
| Android client | Strict IPv4 cleartext policy + private/Tailscale/HTTPS rules; system CA validation; no redirects; pairing proof/Keystore fail-closed; encrypted storage/draft fail-closed + Settings warning; deep-link identifier validation; cross-session event isolation; connection-switch generation guard; parser robustness tests |
| Remote revocation/stop/offline guards | Live revoke closes streams immediately; unresponsive live companion refuses offline device edits; stop signals PID only after admin-token verification; config reload failure is loud |
| Independent review | Isolated-reviewer pass over companion/protocol and Android; 13 companion + 12 Android findings fixed with tests (`REMOTE_SECURITY_AUDIT.md`); not a third-party audit |
| Owner field validation | Physical Android device, cross-network cellular and real voice input passed 2026-12-16 (`docs/remote/PHYSICAL_VALIDATION.md`) |
| Path containment and project roots | Existing `security/path-policy` and authorization tests |
| Destructive command approval | `security/approval`, workflow destructive tests; explicit human approvals |
| Secret scanning/redaction | `security/redact`, secrets, egress redaction tests; no raw value output |
| Network address classification + direct DNS pinning | `security/network-pinned`, network-policy tests; proxy environments fail closed |
| Update manifest integrity | HTTPS, schema, SHA-256, size, Ed25519 project key, GitHub-only redirects |
| Child environment filtering | `AuthorizedExecutor.exec` `safeEnvironment`; injected-secret test |
| Sandbox command scope | Linux/macOS plans scope paths; Windows refuses high-risk execution without backend; command-plan tests only — **no OS sandbox execution claim** |
| Audit log metadata | `security/audit-log`; remote audit redacts code/token/signature/password fields |
| License classification | Four flagged expressions classified with notices; proprietary Claude Agent SDK externalized from bundles (patch 0030); no legal opinion claim |

## Explicit boundaries / non-claims

- **OS sandbox:** not implemented as a verified kernel boundary; production
  supported scope is trusted local workflows with explicit approvals and
  fail-closed high-risk execution where no backend exists.
- **Filesystem TOCTOU/hardlink races:** canonical/realpath, `O_NOFOLLOW` where
  available and post-mkdir rechecks reduce risk; a kernel handle-based guarantee
  across all OSes is not claimed.
- **Prompt-injection authority:** explicit approval and capability boundaries
  remain the enforcement; a complete provenance/taint model is not claimed.
- **Proxy-aware egress:** proxy environments are rejected (fail closed); direct
  DNS-to-socket pinning is tested.
- **Third-party audit, multilingual voice scoring, live vendor certification:**
  not claimed; independent internal reviewer pass and owner field validation are
  recorded.
- **Secret non-leakage through every integration path:** tests cover egress,
  redaction, audit and remote logs; exhaustive proof is not claimed.

## Required follow-on work (non-blocking for supported scope)

1. Kernel-enforced OS sandbox backends with adversarial escape tests.
2. Handle-relative filesystem operations on Windows/Linux/macOS for race-free
   authorization.
3. Multi-step injection/taint fixtures into every tool/approval path.
4. Protocol fuzzing for `/v1`, SSE framing and file preview paths.
5. Third-party independent security/accessibility/legal review.
