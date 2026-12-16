> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Security threat model

Date: 2026-11-28  
Scope: local CLI/TUI, index/memory/workflow, remote companion, Android protocol.

## Assets

Source and repository data, local filesystem outside the project, credentials and
secrets, agent tool authority, release signing keys, device identity keys,
conversation/output data, session control.

## Threats and controls

| Threat | Entry point | Existing control | Residual |
| --- | --- | --- | --- |
| Malicious repository/prompt injection | indexed files, README, tool output | Untrusted-data context boundary; deterministic egress redaction; no policy changes from content | No formal taint model |
| Path traversal / absolute path | remote files, index, quality | Relative-only project paths, `..` rejection, realpath containment | Platform edge cases |
| Symlink/junction/reparse escape | file preview, folder creation, index | No-follow reads, realpath recheck after mkdir, skip symlinks | Windows junction coverage incomplete |
| TOCTOU | file access | Recheck after creation; no privileged follow | Not exhaustively race-tested |
| Shell/command injection | remote command/agent tools | Commands explicit non-default; `shell.exec` + `command.execute`; argv arrays; approval boundary | Command templates can shell-interpolate by design |
| Unauthorized remote device | `/v1` | ECDSA signed requests, timestamp/nonce, device binding, policy-scope intersection | No independent audit |
| Replay | `/v1` | Nonce cache + timestamp | In-memory cache resets on restart |
| Capability escalation | remote routes | Method-aware capability matrix after auth | Unknown future routes need mapping |
| File deletion | remote files | Separate non-default `delete` scope; no v1 deletion endpoint | Future route must preserve check |
| Secret leakage | logs/errors/memory/ctx | Redaction, secret rejection, audit projection omits payloads | Debug instrumentation can leak |
| Update tampering | update channel | HTTPS, checksum/signature verification | Project-local key; no rotation/revocation |
| Resource exhaustion | index/remote | Body/SSE/file caps, bounded concurrency, rate limits | No hard RSS cap |
| Stolen Android device/key | pairing/Keystore | Non-exportable key, revocation, expiry | No biometric gate |
| Malicious dependency | install/build | License inventory, OSV scan, lockfile pinning | No full reachability/independent audit |

## Trust boundaries

1. Repository/tool/remote text is **data**, never policy.
2. Agent output is a claim until verified by evidence.
3. Remote decisions are enforced at the server dispatch boundary, not the UI.
4. Memory/proposals cannot change retrieval until owner approval.
5. Release signing is project-local; it is not an independent publisher identity.

## Test evidence

- Remote auth/contract: **15 pass** (signature, replay, route/scopes, symlink read).
- Security/fuzz: **24 pass**.
- Full acceptance includes egress/fuzz/remote tests.
- Capability matrix tests cover `files != fs.delete` and `chat != shell.exec`.

No complete-sandbox or independent-audit claim is made.
