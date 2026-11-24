# Incident response

## Purpose

A repeatable response for a confirmed or suspected security issue in OCX or in its pinned upstream integration.

## Roles

- **Incident lead**: repository maintainer on duty; owns the timeline and decisions.
- **Security reviewer**: validates impact, reproduction and fix.
- **Release owner**: blocks or ships the release.
- **Communications owner**: publishes advisory and user guidance.

For a small project one person may hold several roles; the separation is recorded anyway.

## Severity and first response

| Severity | Examples | First response |
| --- | --- | --- |
| Critical | updater compromise, unauthenticated remote code execution, credential exfiltration in default path | Private advisory, stop releases, patch within 24h if feasible |
| High | path escape, secret printed in default output, reachable dependency RCE | Private advisory, patch before next release |
| Medium | limited information disclosure, denial of service in a command | Fix in next planned release |
| Low | hardening gap with no demonstrated impact | Backlog |

## Steps

1. **Acknowledge** the report privately within 6 business days.
2. **Reproduce** on the supported baseline with a minimal case; record exact versions and platform.
3. **Contain**: disable the affected command/channel in release configuration if needed; do not silently remove evidence.
4. **Assess**: determine affected versions, reachability, prerequisites, and whether user data was exposed.
5. **Fix**: minimal patch plus a regression test. Do not bundle unrelated changes.
6. **Verify**: run the security regression suite, the affected package tests, and a build.
7. **Release**: publish a patch release with checksums and a clear advisory. If the updater is affected, publish manual instructions and do not rely on the compromised path.
8. **Notify**: users, upstream (if the issue is inherited), and dependency maintainers as appropriate.
9. **Post-incident**: write a blameless review with timeline, root cause, detection gap, and preventive actions. Add tests.

## Updater compromise

If the update channel is suspected:

- Revoke signing keys or tokens.
- Publish a manual verification procedure with known-good hashes.
- Treat every auto-updated installation as potentially compromised; provide detection and remediation guidance.
- Do not push another auto-update until the channel is verified.

## Secret exposure

If a secret is exposed in logs, reports or a release artifact:

- Remove the artifact and rotate the secret where possible.
- Publish guidance without repeating the secret.
- Add a regression test that scans the output format for the fixture pattern.

## Evidence handling

Keep private reproductions and logs in a restricted location. Do not attach secrets, customer source or raw audio. Redact before sharing.

## Communication

Use GitHub Security Advisories for coordinated disclosure. Publish a concise advisory: affected versions, fixed version, impact, workaround, credits. Do not overstate certainty; state what was verified.
