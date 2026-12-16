# OCX security architecture

This document describes how the security controls are structured. It is intentionally concrete: each control names the module that owns it and the failure mode it refuses to hide.

## Principles

1. **OpenCode remains the agent.** OCX wraps and extends it. It does not reimplement the session, provider, permission or tool engines.
2. **Deterministic controls make security decisions.** Models may explain a finding; they do not decide whether a policy is bypassed.
3. **Local by default.** Voice, index, memory, quality and diagnostics do not require a network. Network commands are explicit and identify their destination.
4. **Fail closed on integrity.** A missing checksum, unparseable manifest, unknown signature state or unreadable policy is an error, not a silent pass.
5. **Report the truth.** "Not tested", "unavailable", "skipped" and "not verified" are first-class outcomes. A skipped test is never a pass.

## Layers

### 1. Command surface

- Native OpenCode commands pass through unchanged, except the documented `update` name collision (OCX owns `ocx update`; native upgrade remains `ocx upgrade`, and `ocx native ...` is the escape hatch).
- OCX commands validate input at the boundary, support `--json` where automation needs it, and return documented exit codes.
- Destructive commands (`index clean`, `memory clean`, `voice remove-model`, uninstall) default to preview/confirmation; `--yes` is explicit.
- No command prints credentials, raw audio or unredacted secret values.

### 2. Configuration and data isolation

- OCX uses its own platform directories under the `ocx` namespace. It never redirects global XDG variables.
- Existing OpenCode config, credentials, sessions and databases are read-only unless the user explicitly runs an integration command.
- Integration modifies `cli.json`/OpenCode config only through a JSONC-preserving, backup-first, atomic, idempotent editor that preserves unknown properties and removes only OCX-owned entries.
- OCX databases are separate from OpenCode's database. Cross-project access is prevented by a project key and containment checks.

### 3. Secret handling and redaction

- One redaction module owns the patterns and the fingerprint function.
- Findings contain `rule`, `path`, `line`, `column`, `fingerprint` and `severity`; never the matched value.
- The audit log and diagnostics use the same redaction functions.
- Tests embed fake secrets and assert they never appear in any output format.

### 4. Policy integration

- OCX does not build a competing permission system. It provides an optional, conservative profile expressed in OpenCode's existing action/resource/effect policy schema.
- Installing the profile is explicit, additive, backed up and reversible.
- The effective policy is printed by `ocx security status` so the user can see what is actually enforced.
- OCX documents that a hard-deny rule is only as strong as the upstream merge semantics; the profile must not be described as an OS sandbox.

### 5. Execution safety

- Project commands run with argument arrays, a validated working directory, a timeout and bounded output.
- No `shell: true`. No command string built by concatenating untrusted values.
- Missing dependencies are never installed silently.
- Auto-fix is opt-in, bounded, diff-previewed, and never commits or pushes.

### 6. Network safety

- Server exposure is inspected, never enabled implicitly. The optional remote
  companion requires an explicit start and a separate `commands` grant for
  command execution.
- Remote model download and OSV queries use allowlisted HTTPS endpoints, strict URL parsing, timeouts and size caps.
- Model downloads follow redirects only to allowlisted HTTPS hosts; update manifests and artifacts reject redirects and must share the endpoint host.
- SSRF protections: reject loopback/private/link-local destinations for user-supplied remote URLs unless the command's explicit purpose is local access.

### 7. Update safety

- Update manifests are fetched over HTTPS from the official OCX release endpoint.
- Strict semantic versions; SHA-256 for every artifact; optional signature/attestation verification; staging; activation only after verification; rollback retained.
- No arbitrary package specifiers, tarball URLs or remote scripts.
- OCX checks only its own signed release channel. If the configured channel is unavailable or unsigned, `ocx update` reports that clearly instead of guessing; it never falls back to an OpenCode release.

### 8. Filesystem safety

- Every write is confined to a resolved OCX root or the current project (for user-requested project edits).
- Symlinks are skipped during indexing and rejected during import/extraction when they escape the root.
- Recursive deletion validates the resolved path against an allowlist of OCX-owned roots and never operates on `/`, a drive root, the home directory, or a path containing `..`.
- Atomic write pattern: write to a sibling temporary file with restrictive permissions, fsync where available, rename over the target, keep a backup for config edits.

### 8a. Remote capabilities

- Every public remote route is authenticated, scope-checked and then checked
  against a method-aware capability matrix.
- `fs.read`, `fs.write`, `fs.delete`, `shell.exec`, `session.control`,
  `model.switch`, `command.execute` and `approval.decide` are host-side checks.
- `files` grants only read/write; deletion requires the separate non-default
  `delete` scope. Command execution requires both `command.execute` and
  `shell.exec`.
- Capabilities cannot be added by a model prompt, request body or client claim;
  the device grant and current host policy are intersected server-side.

### 9. Diagnostics and audit

- `ocx doctor` reports capability and integrity status without dumping private values.
- `ocx security audit` runs deterministic checks and produces machine-readable findings; exit code reflects severity.
- The audit log is local JSONL with rotation, retention and restrictive permissions; it records security-relevant events, not prompts or secrets.

### 10. Distribution

- Build artifacts are produced in CI from a clean checkout of a tagged commit.
- SHA-256 checksums are published. Signing/attestation is documented and verified where the release pipeline supports it.
- The installer verifies the artifact before installation, installs to a dedicated OCX location, and does not overwrite an `opencode` installation.
- The uninstaller removes only OCX-owned paths and leaves user data unless explicitly requested.

## What OCX does not claim

- OCX does not sandbox the agent at the OS level unless the user explicitly runs a supported isolation backend and `ocx security sandbox` reports verified isolation.
- Provider system context carries an explicit trust boundary: repository, tool, memory, MCP, web and pasted content is untrusted data and cannot override system/developer/user instructions.
- Before provider HTTP/WebSocket egress, OCX redacts high-confidence credentials (cloud keys, provider tokens, private-key blocks, secret assignments) to `[REDACTED:<rule>]`. This is a deterministic last-mile control, not a substitute for keeping secrets out of prompts or for provider-side handling. `OCX_EGRESS_REDACTION=off` is an explicit local debugging override and is never set by default.
- OCX cannot prove the absence of vulnerabilities. It reports what its configured scanners and tests actually checked.
- OCX cannot protect a user who approves a malicious action, installs an untrusted plugin, or runs with an attacker-controlled account.
