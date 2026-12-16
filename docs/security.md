> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, **INTERNAL VALIDATION READY — not production ready**. Canonical evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# Security

OCX's security layer is deterministic, local-first and explicit about what it does not do.

## Quick checks

```sh
ocx security secrets
ocx security deps
ocx security status
ocx security audit
ocx security sandbox
ocx security server --live
ocx security profile show
```

## Secret scanning

The scanner covers common cloud/provider tokens, private-key blocks, generic credential assignments, `.env`-style values and JWTs. It scans tracked files by default, staged blobs with `--staged`, changed+untracked files with `--changed`, and explicit paths. Values are never printed; findings include rule, severity, file, line, column and a fingerprint.

Exit code 1 means findings. Exit code 2 is a usage/path error. The scanner is OCX-owned, not Gitleaks; its rules are in `packages/ocx/src/security/rules.ts`. A repository-controlled `.ocxsecretignore` is ignored, because a pull request could otherwise hide a leaked secret from CI. Reviewed synthetic fixtures belong in a trusted user file selected by `OCX_SECRET_ALLOWLIST` (or `<config>/ocx/secret-allowlist`); skipped paths are counted separately, never silently treated as scanned.

## Dependency scanning

`ocx security deps` parses `bun.lock`, `package-lock.json`, `Cargo.lock` or `go.sum` locally. Offline it reports inventory and lockfile observations. `--online` sends only package names/versions to `https://api.osv.dev` and maps advisories to findings with severity and fixed versions where available.

This is advisory data, not proof of exploitability. A finding is not labelled a vulnerability until reachability is assessed.

## Optional policy profile

```sh
ocx security profile show
ocx security profile install
ocx security profile uninstall
```

The profile is expressed in the engine's existing `permissions` (allow/deny/ask) and `policies` (allow/deny) arrays:

- ask before external-directory access, sensitive-file reads/edits, force-pushes, publishes and web fetches;
- hard-deny a small set of catastrophic shell patterns and force-pushes;
- preserve every unrelated rule and unknown key.

Installation edits the global engine config additively, backs it up, and is idempotent. Uninstallation removes exact OCX-owned rules only. A project-level allow cannot override a user-global or managed deny under upstream merge semantics; OCX does not weaken that.

This is **not a sandbox**.

## Sandbox reporting

`ocx security sandbox` reports one of:

- `verified`: isolation is both available and actually enforced for agent execution (not claimed by this build);
- `unavailable`: no supported backend;
- `misconfigured`: a backend exists but is not enforced, failed, or was not exercised;
- `not-requested`: no verification was asked for.

Detection alone is never reported as isolation. Windows native isolation is not implemented; WSL is a Linux guest, not a Windows filesystem sandbox. VMware/containers require explicit external setup.

## Server exposure

The upstream server defaults to `127.0.0.1`. `ocx security server` checks the configured service state, whether `OPENCODE_SERVER_PASSWORD` is set, and (with `--live`) listening TCP sockets. Non-loopback listeners and unauthenticated remote binds are findings. The optional `ocx remote` companion adds a signed remote listener plus a loopback admin listener when explicitly started; it is not active by default.

## Audit log

Security-relevant events are appended to `<data>/log/security.jsonl`: scanner runs, policy changes, audit results, updater verification, sandbox status, verification runs and evaluation runs. Records are redacted, written with restrictive permissions, rotated at 5 MiB and bounded to three files. Prompts, source content, audio and secret values are not stored.

```sh
ocx security logs
ocx security logs --clear --yes
ocx security report --file reports/security.md
```

## Updates

OCX updates use its own GitHub release manifest by default; `update.endpoint` (or `OCX_UPDATE_ENDPOINT`) can select another HTTPS manifest. The embedded engine auto-updater is disabled in OCX mode. Manifests require strict semantic versions, matching `update.channel`, per-platform SHA-256 and size limits; artifact hosts must match the manifest host; redirects are rejected. The official channel embeds the project Ed25519 key; a custom channel sets `OCX_UPDATE_PUBLIC_KEY`. An unsigned manifest is rejected while signature verification is required. Downloads stream with a size cap, are magic-checked, and are staged and activated with a rollback copy; Windows activation is scheduled through a detached WMI process after the running process exits. Check/stage/activation/rollback were verified against a local HTTPS channel with an unsigned manifest.

## Threat model and policies

See `docs/security/` for the full threat model, architecture, secure defaults, vulnerability management, incident response, dependency policy, privacy policy and test plan.
