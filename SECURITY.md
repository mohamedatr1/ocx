# Security

OCX is an independent overlay project built on a pinned OpenCode checkout. Security reports for OCX should go to the OCX repository, not to the upstream project.

## Report a vulnerability

Use the repository's GitHub Security Advisory "Report a vulnerability" tab. Do not open a public issue with exploit details. Include:

- OCX version (`ocx version --json`), upstream version, OS/arch;
- the command or configuration involved;
- reproduction steps and impact;
- whether the issue affects upstream OpenCode as well.

We aim to acknowledge reports within 6 business days.

## Security model

OCX inherits OpenCode's agent runtime and permission system. The upstream permission system is a UX guardrail, **not an operating-system sandbox**. OCX does not claim to sandbox the agent unless a supported OS-level backend is present and `ocx security sandbox --verify` reports verified isolation.

OCX Remote (Android) adds a signed, per-device companion boundary: device ECDSA P-256 keys, single-use pairing codes, per-device scope/capability checks, pairing disable/revocation, config-reload/credential-expiry stream closure, pre-restart timestamp replay guard, project/host path confinement, and local-only notifications with defined delivery guarantees. Sensitive scopes (`approvals`, `commands`, `filesystem=host`) are opt-in with explicit warnings/consent and documented risk assessment. An independent internal security review pass completed for 1.0.0 with findings fixed (`REMOTE_SECURITY_AUDIT.md`); a third-party external audit is not claimed. See `docs/remote/SECURITY_MODEL.md`, `docs/remote/SENSITIVE_SCOPES.md`, `docs/remote/NOTIFICATIONS.md`, and `docs/remote/PHYSICAL_VALIDATION.md`.

Server mode is opt-in. OCX never enables or exposes a network listener for its own features. `ocx security server` reports static exposure and, with `--live`, listening TCP sockets.

## Policies and threat model

- [Threat model](docs/security/threat-model.md)
- [Security architecture](docs/security/security-architecture.md)
- [Secure defaults](docs/security/secure-defaults.md)
- [Vulnerability management](docs/security/vulnerability-management.md)
- [Dependency policy](docs/security/dependency-policy.md)
- [Privacy policy](docs/security/privacy-policy.md)
- [Incident response](docs/security/incident-response.md)
- [Security testing](docs/security/security-testing.md)

## Supported versions

Security fixes are provided for the latest OCX release line. Because OCX tracks a pinned upstream commit, an upstream advisory may require an upstream sync; the compatibility matrix records affected ranges and whether the pinned release is actually affected.

## Out of scope

- Vulnerabilities in the upstream OpenCode agent runtime or configured model providers, except where OCX integration reintroduces them.
- Behavior of extensions, MCP servers or plugins the user explicitly installs.
- The permission prompt being bypassed by a user who approves an action.
- Sandbox escapes when no OS-level sandbox is active.
