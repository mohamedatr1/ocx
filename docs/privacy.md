# Privacy

OCX is local-first and has no telemetry.

- No usage analytics, crash upload, identifiers or feature-flag reporting.
- No automatic source, transcript, audio, index or memory upload.
- Voice recognition is local; there is no cloud fallback.
- Secret findings are redacted.
- Audit logs contain metadata only.
- Network access is limited to explicit commands: model provider calls through OpenCode, `security deps --online` (OSV), `upstream check` (git remote), `voice setup` (verified model download) and an explicitly configured update channel.

See [docs/security/privacy-policy.md](security/privacy-policy.md) for the data inventory, retention and deletion controls.

## Data locations

`ocx doctor --json` prints the paths (without private values). Defaults use the `ocx` namespace under XDG-style roots; `OCX_*_DIR` overrides are documented in `docs/configuration.md`.

## Deletion

```sh
ocx index clean --all --yes
ocx memory clean --expired --yes
ocx voice clean --yes
ocx security logs --clear --yes
ocx eval clean --yes
```

Uninstall removes the executable and keeps user data unless `--purge`/`-Purge` is passed.

## Limits

OCX cannot prevent a user from pasting secrets into a prompt, approving a dangerous action, installing a malicious plugin, or sending source to a configured model provider. Those actions are governed by the user, the provider's policy and OCX/OpenCode permission prompts.
