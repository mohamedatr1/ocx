# Independent review gates

No independent reviewer or external audit was available for this release
candidate. These are the gates that must remain closed until one is recorded.

| Gate | Required evidence | Current status |
| --- | --- | --- |
| Threat model and remote auth | external reviewer sign-off against `docs/security/threat-model.md` and `docs/remote/SECURITY_MODEL.md` | not performed |
| Pairing identity binding | independent malicious-key test and code review | repository tests pass; no external review |
| Release signing | independent verification of the public key, checksums and update manifest | project-local key only |
| Android physical handshake | real phone on cellular and private network; pairing, revoke, reconnect, poor-network recovery | not available on this host |
| Sandbox claims | independent OS-isolation probe on each claimed platform | no sandbox claim is made |
| Performance | independent large-repository benchmark on declared hardware | local synthetic baseline only |
| Dependency/SBOM | independent review of critical/high advisories and SBOM completeness | internal inventory only |

## Release rule

Do not describe OCX as independently audited, production-certified or
OS-sandboxed until the corresponding gate has an identifiable reviewer,
scope, date and evidence artifact. The absence of a gate is not a pass.
