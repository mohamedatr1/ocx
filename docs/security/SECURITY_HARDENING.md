# OCX Security Hardening — Phase 0 Assessment

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


- Date: 2026-11-27
- Status: audit only; **no security certification claim**
- Audit: [`docs/OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)
- Related: `docs/security/threat-model.md`, `docs/remote/SECURITY_MODEL.md`,
  `docs/audit/BLOCKED_GATES.md`

## 1. Verified controls

- Device-bound ECDSA P-256 request signing with timestamp/nonce replay defense.
- Single-use pairing code, signed server proof, device fingerprint/SPKI checks,
  revocation and expiry.
- Scope/capability intersection; default least privilege excludes approvals and
  terminal.
- Path containment, `..`/absolute rejection, realpath checks, no-follow host
  preview where supported.
- Bounded remote body/stream/file-preview sizes and per-device stream limits.
- Loopback-only admin server with a random bearer token.
- Canonical secret scanner/redactor, fingerprints instead of values, local
  allowlist and audit log.
- Update HTTPS/semver/channel/same-host/SHA-256/size checks and optional
  Ed25519 manifest signature.
- Quality/voice child processes use argv arrays and timeouts, not string shell
  interpolation in the audited paths.

## 2. Release-blocking finding

### SEC-01 — Remote command scope can reach host shell execution (High) — **MITIGATED BY EXPLICIT CAPABILITY**

**Current behavior:** `POST /v1/projects/:p/sessions/:s/command` and command
discovery require the non-default `commands` scope, whose capability is
`command.execute`. `commands` is absent from `DEFAULT_SCOPES`; a device must be
paired after the host explicitly adds it. The `chat` scope alone is insufficient.
Command templates can still perform host shell interpolation upstream, so
`commands` is a high-trust grant; command arguments are size-limited but templates
are not sandboxed. Every accepted command is audited.

The historical vulnerability was that the remote endpoint `POST /v1/projects/:p/sessions/:s/command` is authorized by
the default `chat` scope and forwards client-provided command `name` and `text`
to the upstream session command path. Upstream substitutes command arguments
before evaluating `!` shell interpolation, and the session command path does not
perform a permission prompt. A repository-provided command plus a paired device
can therefore cause host command execution.

**Required Phase 1 action:**

1. Deny remote access to shell-interpolating/template commands, or require an
   explicit separate capability plus host approval for every invocation.
2. Do not rely on command-name filtering alone; validate the resolved command
   and its template.
3. Add regression tests covering interpolation, queue/steer modes, custom
   commands, missing/denied approvals and cross-project scope.
4. Keep the endpoint disabled in release configurations until the test exists.

The endpoint remains a high-risk capability, but it is no longer reachable
through the default device scopes. Enabling it requires an explicit host policy
change and a new pairing; it is not a default chat capability. Regression tests
cover the scope gate; per-invocation approval remains a roadmap item.

## 3. Other findings

| ID | Severity | Finding | Status |
| --- | --- | --- | --- |
| SEC-02 | Medium | Project `.env`/key files readable through default `files` scope without redaction or audit | **MITIGATED (project previews)** — sensitive paths rejected; list/read audited; host mode remains explicit |
| SEC-03 | Medium | SSE filtering can leak events across project or scope boundaries; docs overstate precision | PARTIAL |
| SEC-04 | Medium | Project file reads buffer upstream response before the 2 MiB check | PARTIAL |
| SEC-05 | Medium | Egress redaction skips compressed/multipart/body-signed requests and catches errors open | PARTIAL |
| SEC-06 | Medium | Prompt-injection boundary is instruction text; untrusted evidence is injected as a system part | PARTIAL |
| SEC-07 | Medium | Audit logging is best-effort; remote file reads and scan errors are not audited | PARTIAL |
| SEC-08 | Medium | Android private mode accepts cleartext HTTP to any CGNAT address; no response signing | PARTIAL |
| SEC-09 | Low | Upstream service discovery trusts any service file URL and sends Basic auth there | PARTIAL |
| SEC-10 | Low | Protocol fixture is incomplete/one-directional; undocumented routes can drift | PARTIAL |
| SEC-11 | Low | Key/runtime files follow symlinks and directory mode is not explicitly 0700 | PARTIAL |
| SEC-12 | Testing | Live remote authorization/integration test is opt-in and absent from CI | MISSING |
| SEC-13 | Low | No pinned/rotation store for update signing keys | PARTIAL |
| SEC-14 | Low | `terminal` scope remains unused; command route now has explicit `commands`/`command.execute` | MITIGATED for command route |
| SEC-15 | Medium | Core egress rule set was a divergent subset of the canonical scanner | **MITIGATED (critical forms)** — AWS secret-key, Slack webhook, Stripe test and env-secret rules added; broader parity remains |
| SEC-16 | Wrong claim | Architecture docs previously said no listener; remote starts listeners only when explicitly started | FIXED in docs; add docs check |
| SEC-17 | Wrong claim | Native mode is not behaviorally unchanged: core plugin, logo and `/pair` changes apply unconditionally | BROKEN |

## 4. Threat-model corrections

- `files` scope must be treated as **sensitive project-data access**, not a
  harmless preview: include redaction, audit and explicit trust labeling.
- A permission filter is not an OS sandbox; keep the sandbox status
  `unavailable`/`misconfigured` unless a real backend is verified.
- Repository/MCP/web/memory content remains untrusted even when stored locally.
- Remote is a second network service and must be documented as such.
- Native OpenCode compatibility must be tested separately from OCX mode.

## 5. Hardening sequence

1. **P0:** SEC-01 remote command execution; command route now requires the explicit non-default `commands` scope; add per-command approval before treating it as low risk.
2. **P0:** SEC-15 canonical redaction/secret rules; SEC-03/04 bounds/filtering.
3. **P1:** SEC-02/07 file audit/redaction; SEC-05 fail-closed policy; SEC-06
   structural evidence separation; SEC-08 Android transport.
4. **P1:** native guard, docs truth, symlink-safe key writes, pinned update key.
5. **P2:** independent review, physical-device security tests, public trust
   channel.

## 6. Verification requirements

- Unit/contract tests for every finding.
- End-to-end remote tests in CI with a disposable host and fake project.
- Secret leakage tests for output, audit, context, logs and remote previews.
- Fuzz/path/symlink/size tests.
- A final independent human review before any “secure”/production claim.

No statement in this document constitutes a security certification.
