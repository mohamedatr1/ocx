> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Security hardening report — post-RC review

Date: 2026-11-28  
Scope: host CLI/TUI, local index/memory/workflow, remote companion, Android protocol surface  
Method: source review plus existing negative tests and full acceptance. No external exploitation was attempted.

## Confirmed controls

| Boundary | Evidence |
| --- | --- |
| Remote authentication | Device ECDSA P-256 signature over method/path/body/timestamp/nonce; stale timestamps and replayed nonces rejected |
| Authorization | Device scopes intersected with current host policy; method-aware capability checks run server-side after authentication |
| Capability matrix | `fs.read/write/delete`, `shell.exec`, `session.control`, `model.switch`, `command.execute`, `approval.decide`; `files` does not grant delete |
| Command execution | `commands` is non-default; command route requires both `command.execute` and `shell.exec` |
| Filesystem | Project scope is default; host scope explicit; sensitive paths rejected; path traversal/realpath checks; no-follow previews; post-mkdir realpath recheck |
| Egress | Deterministic credential redaction before provider requests; compressed/unsupported bodies fail closed in the tested path |
| Audit | Redacted local JSONL with rotation; remote command denials audited |
| Secrets | Scanner rejects secret-like memory/proposal/import content; output never prints values |
| Updates | HTTPS, checksum and signature verification; no public key rotation or revocation service exists |

## Negative evidence

- `remote-auth.test.ts` + `remote-contract.test.ts`: **15 pass**, including replay rejection, signature/timestamp checks, symlink-safe file read where supported, scope/capability denial and route matrix.
- Security/fuzz suite: **24 pass**, 973 expectations.
- Full acceptance: remote auth/contract, egress hooks and fuzz all pass.
- P6 matrix explicitly proves `files` does not imply `fs.delete`, and `chat` does not imply `shell.exec`.

## Confirmed limitations

1. **No independent security audit.** Local tests do not prove absence of vulnerabilities.
2. **No OS sandbox.** Sandbox detection reports `unavailable`/`misconfigured`; agent execution is not isolated.
3. **No remote file-deletion route.** `fs.delete` is enforced at the capability layer for future/delete paths, but v1 exposes no deletion endpoint.
4. **Dependency reachability/license policy is incomplete.** OSV inventory is vulnerability-focused; no comprehensive reachability or license allowlist enforcement for the whole graph.
5. **Prompt-injection separation remains partial.** Context is labelled untrusted; no formal taint model.
6. **Physical Android/Keystore/network validation absent.**
7. **Windows symlink negative test can skip** when symlink privilege is unavailable; Unix CI is needed for full coverage.

## Boundary assessment

Authorization is enforced at the final remote dispatch boundary, not only in the UI or CLI parser. File operations add path containment and no-follow checks at the file access boundary. The remaining risk is not a missing check in the exercised routes; it is the absence of independent review and isolation.

No vulnerability is claimed fixed without a test above; no complete-sandbox claim is made.
