> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Threat Model

This is an audit-level summary; the detailed repository threat model is
`docs/security/threat-model.md`.

## Assets

Source code; provider and cloud credentials; session prompts/transcripts; index
and memory databases; voice audio/transcripts; release/update binary; host
filesystem and network identity; Android device key; remote admin token.

## Trust boundaries

| Boundary | Trusted | Untrusted |
| --- | --- | --- |
| CLI arguments/environment | OCX-owned values | User input, CI variables, wrappers |
| Project files | Nothing by default | README, source, docs, config, symlinks, generated files |
| Model/tool output | Nothing | Text, tool calls, memory, MCP/web content |
| Local DB | Locally produced/schema-validated | Imported records, stale rows |
| Android | Keystore identity | Network, host responses, system speech intent |
| Remote API | Authenticated scoped device | All request bodies and command text |
| Update channel | Signed/checksummed official endpoint | Redirects, mirrors, unsigned manifests |

## Key threats and residual risk

- **Prompt injection through repository/tool/memory**: trust boundary text is
  appended to system context, but the upstream agent may still follow embedded
  instructions. No deterministic prevention at the model layer.
- **Remote shell via command templates**: confirmed high risk (see SECURITY_AUDIT
  SEC-01); default `chat` scope is insufficient isolation.
- **Host filesystem exposure**: opt-in `filesystem=host` allows reading every
  accessible file/create folders; treat paired device as fully trusted.
- **Secret exfiltration**: scanner/redaction are high-confidence subsets; egress
  skips binary/body-signed/multipart content. No formal coverage proof.
- **Malicious updates**: strict HTTPS/hash/signature path, but project-local key
  and no revocation service.
- **Supply chain**: pinned lockfile and OSV inventory; 59 noncritical findings
  recorded, no reachability analysis.
- **Local attacker**: same-user malware can read admin token, index, memory and
  voice files; not defended.
- **Android compromise**: non-exportable key and revocation, but no biometric
  gate; command/file scopes can be powerful.
- **Resource exhaustion**: file/byte/output/time caps exist; index RSS and
  benchmark/context workloads still need hard budgets.

## Security invariants to enforce

1. No remote command path without an explicit, separate capability and host
   approval; no shell interpolation in default chat scope.
2. Every remote file/command/approval operation emits an audit event.
3. No secret value in output, logs, reports, memory, or remote previews.
4. Evidence and release artifacts must be bound to a code identity.
5. Do not claim OS sandbox isolation until a verified backend is exercised.
6. Network exposure is opt-in and shows the destination/policy to the owner.
