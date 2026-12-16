# Secure defaults

OCX must be safe to run without a configuration ceremony. These are the defaults the code enforces, not aspirations.

## Network

- No telemetry. No analytics endpoint. No crash upload.
- Voice: local engine only; no cloud fallback; no automatic model download without `ocx voice setup`; downloads require checksum verification.
- Index, memory, verify, doctor, model list/recommend: local only. Dependency scanning performs a network request only with `--online` (or explicit `ocx security deps --online`). Upstream checking performs a network request only with `ocx upstream check`.
- Server mode: never started implicitly by an OCX command except where an upstream command already requires a server (for example `ocx models`). The optional remote companion adds public/admin listeners only after explicit `ocx remote start`; it is off by default.
- Model downloads and update manifests use HTTPS with strict host allowlists, redirect validation and size caps; update redirects are rejected.

## Secrets

- Detected secret values are never printed. Output shows rule, file, line, severity and a non-reversible fingerprint.
- Memory writes are screened for secret patterns and rejected by default.
- Diagnostics redact environment values and config secrets.
- Audit logs never store prompts, source content, audio or secret values.
- Temporary files use restrictive permissions where the OS supports it and are deleted on success, failure and interruption.

## Filesystem

- OCX writes only under its own platform directories and the current project (when the user explicitly asks for project changes).
- Symlinks are not followed during indexing; import/extraction rejects escaping paths.
- Destructive commands validate resolved roots and require confirmation unless `--yes` is given.
- Config edits use backup + atomic replace.

## Execution

- Project commands run as argv arrays, not shell strings, with a working directory inside the project, a timeout and output caps.
- Auto-fix is off by default and bounded when enabled.
- Evaluation workspaces are temporary and cleaned up.
- Voice capture requires an explicit start and stop; no always-on microphone.

## Policy

- The OCX security profile is opt-in. Installing it edits the user's config only on explicit command, after a backup, additively.
- The profile starts in "ask" mode for destructive or exfiltration-prone operations and uses hard denies only for clearly dangerous actions that the user can review.
- The effective profile is printed with its source so the user can see what is enforced.
- OCX never describes a permission prompt as a sandbox.

## Data retention

- Audio: deleted after transcription unless `--keep-audio` is explicitly set. Retained recordings are stored under the OCX data root with a documented retention period and can be deleted with `ocx voice clean`.
- Transcripts: printed to the terminal or returned to the caller; not persisted as logs. If the user saves a transcript, it is a normal file they control.
- Index: derived data; can be deleted and rebuilt. No source code leaves the machine.
- Memory: opt-in; user can inspect, edit, export and delete every record.
- Audit log: metadata only, rotated and retention-bounded.

## Update

- OCX checks its own signed GitHub release manifest by default; no embedded OpenCode updater runs. Strict semver, SHA-256, signature verification, staging, activation after verification and previous-version rollback apply.
- No arbitrary package specifiers, tarball URLs or remote scripts.
