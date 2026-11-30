# OCX threat model

Scope: the OCX CLI, its local services (voice, index, memory, security, quality, models, evaluation), its build and update path, and its relationship to the upstream OpenCode engine.

OCX is an independent fork of OpenCode. It inherits OpenCode's agent runtime, tools, permission prompts and server. It also inherits OpenCode's documented limitation: **the permission system is a UX guardrail, not an operating-system sandbox**. OCX must never describe it as one.

## Assets

1. User source code and project files.
2. Credentials: provider API keys, OAuth tokens, MCP credentials, server passwords, SSH keys, cloud credentials.
3. Session transcripts and prompts (potentially containing source code and secrets).
4. OCX project memory and index databases (derived from source code).
5. Voice recordings and transcripts (highly sensitive; may contain ambient speech).
6. Local model files and voice models (integrity matters; they execute or influence output).
7. The OCX installation and its updater (code execution path).
8. The user's shell, filesystem and network identity.
9. Evaluation workspaces and reports.

## Trust boundaries

| Boundary | Trusted | Untrusted |
| --- | --- | --- |
| CLI arguments / environment | Values produced by the OCX process | User-supplied values, shell history, wrappers, CI variables |
| Project contents | Nothing by default | Source files, README/docs, issue text, `.env` files, symlinks, submodules, generated files |
| Model output | Nothing | All text and tool calls emitted by a model |
| MCP / plugins / skills | Only what the user explicitly installs, and only to the degree documented | Tool descriptions, resources, prompts, plugin code |
| Web / downloaded data | Only allowlisted official release endpoints with verified hashes | Everything else, including redirects, model hubs, benchmark repositories |
| Memory and index databases | Locally produced, schema-validated | Imported archives, stale rows, text that contains instructions |
| Voice input | Local microphone stream | Ambient audio, injected audio, transcripts containing instructions |
| Update channel | Signed/checksummed official OCX releases | Any other URL, package specifier, mirror or HTTP response |

## Threat catalogue

### T1 — Malicious repository content
A repository contains instructions in `README.md`, comments, tests or config aimed at the agent (prompt injection), or files designed to exploit parsing. **Mitigations:** treat all repository text as data; never let file content change security policy; require normal permission approval for consequential actions; indexer only reads allowlisted text files and skips binaries, secrets and ignored paths; scanner output is bounded and parsed defensively.

### T2 — Malicious skills, plugins, MCP tools
A third-party extension executes code or returns adversarial tool output. **Mitigations:** OCX does not install plugins/MCP servers implicitly; `ocx integrate` only touches OCX-owned entries; `ocx security` reports configured extensions and their trust state; OCX never treats extension output as permission grants. OCX does not claim to sandbox third-party extensions.

### T3 — Dependency compromise / supply chain
A dependency or model file is replaced. **Mitigations:** exact versions, frozen lockfile in CI, dependency register with licenses, OSV scanning, SHA-256 verification for downloaded models and release artifacts, SBOM generation, no `curl | sh`, pinned CI actions where practical.

### T4 — Shell command injection
A constructed shell string escapes into a shell. **Mitigations:** quality gate and voice model download execute via argument arrays (`Bun.spawn` with `cmd` + `argv`), never via string interpolation into a shell; user-supplied paths are validated; no `eval`.

### T5 — Path traversal / symlink escape
Indexing or memory import follows `../`, symlinks, junctions or hardlinks outside the project. **Mitigations:** resolve real paths, enforce project root containment on read/write, skip symlinks by default, reject absolute paths in archive imports, validate every path before deletion, never recursively delete an unvalidated path.

### T6 — Archive extraction (Zip Slip)
An update or model archive contains entries with `../` or absolute paths. **Mitigations:** stage downloads; enumerate archive entries; reject absolute, drive-qualified, `..`, and post-resolution escapes; extract only expected file names; verify hashes after extraction; remove staging on failure.

### T7 — Secret leakage in output/logs/audit
Scanners, doctor, verify reports or logs print credentials. **Mitigations:** centralized redaction; secret findings show rule, path, line and a redacted fingerprint, never the value; audit log stores event metadata, not prompts or secrets; `--json` output follows the same redaction; tests assert that fixture secrets never appear in output.

### T8 — Unauthenticated local server / remote exposure
The OpenCode server is started or exposed to the LAN/Internet without authentication. **Mitigations:** OCX never enables server mode for its own features; `ocx security server` inspects the configured bind and password presence; loopback is treated as the default; non-loopback without `OPENCODE_SERVER_PASSWORD` is reported as a finding; OCX does not add network listeners.

### T9 — Cross-origin/browser access to local API
A web page reaches a local server. **Mitigations:** report non-loopback and wildcard CORS configurations; do not add CORS relaxations; document the upstream behavior; recommend password + loopback.

### T10 — Updater compromise
A remote response or mirror supplies a malicious update. **Mitigations:** explicit trusted HTTPS endpoint, strict semver, matching channel, same-host artifact, SHA-256 and size validation, streamed download cap, Ed25519 verification when a key is configured (unsigned manifests are labeled), redirect rejection, staging, rollback, no arbitrary package specifiers and confirmation for activation.

### T11 — Local privilege escalation
OCX writes privileged locations, uses setuid helpers or relies on elevated shells. **Mitigations:** user-scoped directories only; no setuid; no service installation by default; refuse to write outside user data roots; clear errors when permissions are missing.

### T12 — Resource exhaustion
Huge repository, enormous file, zip bomb, audio bomb, unbounded output, runaway eval. **Mitigations:** file size caps, ignore binary/large files, timeouts, output caps, bounded concurrency, eval resource limits, graceful interruption, cleanup.

### T13 — Malicious memory records / prompt injection persistence
A memory record contains instructions that later influence the agent. **Mitigations:** memory is opt-in, user-authored or explicitly approved; retrieval labels records as untrusted stored data; memory content is wrapped/labelled in any prompt injection path; secrets are rejected; edit/delete/export are available.

### T14 — Audio abuse and privacy
Always-on recording, retained audio, uploaded audio. **Mitigations:** explicit start/stop, visible state, timeout, preview and confirmation, no auto-submit, delete audio after transcription by default, no network transcription, explicit consent for retention, local model only.

### T15 — Database corruption / destructive migration
Interrupted migration or malicious SQLite file. **Mitigations:** schema version table, transactional migrations, integrity check, backup before migration, no silent reset, clear corruption error with recovery instructions, foreign keys and busy timeout.

### T16 — Log injection
Untrusted text contains newlines/ANSI escapes that forge log records. **Mitigations:** structured JSONL logs; escape control characters; human output sanitizes ANSI; do not interpolate untrusted text into shell or log fields unescaped.

### T17 — Environment-variable leakage
Diagnostics dump env values or child processes inherit secrets unnecessarily. **Mitigations:** allowlist diagnostic keys; redact values matching secret patterns; child processes receive a minimal documented environment; never print provider keys/tokens.

### T18 — Unsafe deletion
`index clean`, `memory clean`, uninstall or update removes the wrong directory. **Mitigations:** resolve and validate roots, require exact OCX-owned paths, dry-run, confirmation for destructive commands, never follow symlinks during recursive deletion.

### T19 — Model output as authority
A model tells the user/agent that a security setting is safe or instructs it to disable a control. **Mitigations:** security decisions are deterministic code paths; models cannot change policy; permission prompts are enforced by the runtime; OCX commands that modify policy require explicit user invocation.

### T20 — Evaluation execution
Benchmark repositories execute arbitrary code. **Mitigations:** isolated temporary workspace, explicit warning and consent, no network by default where feasible, timeouts, resource limits, cleanup, never run untrusted evaluation on the host silently.

### T21 — Windows-specific path issues
Reserved names, case-insensitivity, UNC paths, junctions, drive-relative paths, MAX_PATH. **Mitigations:** use `path.resolve`/`realpath`, reject reserved device names for generated files, normalize case for containment checks, test on Windows, avoid assumptions about `:` and separators.

### T22 — Unicode path and text attacks
Bidi overrides, homoglyphs, normalization differences, invalid UTF-8. **Mitigations:** preserve UTF-8; do not silently normalize user text; reject control characters in generated filenames; escape terminal output; test Arabic and mixed-direction input.

### T23 — Child process / signal handling
Wrapper or helper leaves orphan processes or loses exit codes. **Mitigations:** OCX executes in-process for its own commands; child processes for quality/voice use explicit argv, timeout, and termination; no shell; handle SIGINT/SIGTERM; never detach silently.

### T24 — Telemetry / silent upload
Hidden analytics or cloud fallbacks. **Mitigations:** no telemetry in OCX code; network calls only for explicit commands (model download, OSV scan, upstream check); each network command reports its destination; no automatic upload of source, transcripts, audio, index or memory.

## T25 - Central authorization boundary (Phase 3)

`security/authorization.ts` evaluates host-supplied rules at the final boundary
and rejects model, repository, tool and remote text as authority. Deny wins over
ask over allow; unmatched requests are denied. Every decision is audited with a
redacted resource. `AuthorizedExecutor` re-checks path containment for read,
write, delete and exec.

Residual: this is not an OS sandbox, does not provide complete taint tracking,
and DNS validation is not socket-pinned. See `docs/security/AUTHORIZATION.md`.

## Out of scope / inherited risk

- Vulnerabilities in the upstream OpenCode agent runtime, provider SDKs or the user's configured LLM provider.
- Malicious behavior of extensions the user explicitly installs and approves.
- OS-level compromise or an attacker with the user's own account privileges.
- The upstream permission system being used as a security boundary. It is not one.
- Model quality, hallucinations and provider data handling.

## Security invariants

1. No telemetry by default.
2. No network request on the default local paths of voice, index, memory, verify, or doctor.
3. No secret value in any output, log, report or audit record.
4. No automatic source/audio/transcript upload.
5. No `sandbox` claim without a verified OS-level isolation check.
6. No update from an unverified source.
7. No destructive path operation without root validation and confirmation.
8. No security policy change triggered by untrusted content.
