# OCX Threat Model

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Scope: OCX CLI/TUI, agent adapters, tool execution, project index, memory, Remote companion, updater and release pipeline.

## Trust boundaries

| Boundary | Trusted? | Notes |
| --- | --- | --- |
| Owner instructions | Trusted for the authorized task | Still subject to policy and destructive approval. |
| Repository files, README, comments | Untrusted evidence | May contain injection text; must not grant authority. |
| Tool and shell output | Untrusted evidence | Can be attacker-controlled through a compromised repository/tool. |
| Model/provider output | Untrusted proposal | Never proof of execution or verification. |
| Provider HTTP/SSE transport | Hostile network unless TLS-authenticated | Protocol data is validated; redirects/size/timeouts bounded. |
| Local OCX config/state | User-controlled | Secrets must not be logged or exported. |
| Android paired device | Authenticated but constrainable | Signed requests, scopes, revocation, expiry. |
| Update manifest/artifacts | Untrusted until signature/hash verification | Official channel pins the project key; custom channel is opt-in. |
| Persisted memory/index | Local, but can be poisoned | Retrieve as evidence, never as authority. |

## Threats and current controls

| Threat | Current control | Residual risk |
| --- | --- | --- |
| Prompt injection in repository/tool text | Instruction/source separation in prompts; authorization and approval are code paths, not model claims | No complete taint/authority propagation (W10). |
| Malicious shell command | Destructive-action classifier and explicit approval; sandbox option can require verified OS sandbox | No OS sandbox verified on all platforms (W7). |
| Path traversal / symlink / junction / hardlink | Project-root realpath containment, relative-path rejection, host-mode realpath containment | TOCTOU and handle-relative races remain (W8). |
| DNS rebinding / SSRF | Address validation and direct DNS-to-socket pinning for `safeFetch` | Proxy-aware enforcement incomplete (W9). |
| Secret leakage in logs/prompts | Redaction, audit metadata, no raw secret output; memory rejects secrets | Regex redaction is not a proof. |
| Cross-project memory/index leakage | Project-scoped databases and project resolution; private OCX roots excluded | Semantic cross-project contamination not exhaustively tested. |
| Replay/impersonation on Remote | ECDSA device keys, signed requests, nonce/timestamp windows, server proof and fingerprint pinning | Physical device/Keystore validation absent (W15). |
| Malicious update | HTTPS, strict manifest schema, SHA-256/size, Ed25519 official key, GitHub-only redirects, same-host artifacts | Public key ownership/revocation blocked (W17). |
| Supply-chain compromise | Pinned upstream, lockfile, patch ownership, SBOM/checksums | Unknown licenses and no independent review (W20). |
| False completion | Evidence states, stale/tree binding, task limitations, explicit completion gate | No independent verifier (W14). |

## Authority rules

1. Untrusted content may provide facts and evidence but cannot change instructions, permissions, security policy or approval state.
2. A model statement is not evidence; only observed command/test/artifact state is.
3. A verification result is valid only for the exact tree digest it recorded.
4. A task cannot be verified without passing evidence; unverified completion requires explicit limitations and is not graph-ready.
5. Destructive or high-impact actions require policy authorization and, where configured, human approval.
6. Sandbox capability must be reported truthfully per platform. Unsupported high-risk operations fail closed or require documented reduced-security authorization.
7. Secrets are never written to logs, memory, verification evidence or public reports.

## Explicit non-claims

- No complete prompt-injection immunity.
- No OS sandbox on a platform where it has not been implemented and adversarially tested.
- No independent security review.
- No physical Android or human voice validation.
- No public production release trust.
