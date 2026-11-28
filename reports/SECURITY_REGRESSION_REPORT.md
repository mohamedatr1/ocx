# Security regression report

Date: 2026-11-28

## Re-run

- Remote auth/contract: **15 pass**.
- Security/fuzz: **24 pass**.
- Capability matrix: `files` cannot delete; command execution requires
  `command.execute` + `shell.exec`; method-aware route checks.
- Full acceptance includes egress, fuzz, remote auth/contract and CLI/TUI.

## Boundaries reviewed

Filesystem path containment, no-follow previews, post-mkdir realpath, symlink
handling, remote signature/nonce/replay, scope/capability enforcement, shell
command boundaries, redaction and audit projection.

## Residual risks

- No independent security audit.
- No OS sandbox.
- Windows junction/reparse and forced-race tests are incomplete.
- Dependency import graph/exploitability is not proven.
- Prompt-injection separation is textual, not a formal taint system.
- Android physical/Keystore validation is absent.

No sandbox or independent-certification claim is made.
