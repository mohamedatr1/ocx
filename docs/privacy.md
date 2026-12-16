# Privacy

OCX is local-first and has no telemetry.

- No usage analytics, crash upload, identifiers or feature-flag reporting.
- No automatic source, transcript, audio, index or memory upload.
- Voice recognition is local; there is no cloud transcription fallback.
- Voice AI polish is off by default. When you explicitly enable `voice.polish: "ai"` (or `/voice polish on`), only the transcript is sent to the selected model provider for cleanup; audio remains local.
- Secret findings are redacted.
- Audit logs contain metadata only.
- Network access is limited to explicit commands: model provider calls through the engine (including opt-in voice polish), `security deps --online` (OSV), `upstream check` (git remote), `voice setup` (verified model download) and the OCX update channel (or an explicitly configured mirror).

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

## Prompt completion learning

- Learned state is local to OCX and stored under the OCX state root, not in the upstream state tree: `<state>/completion/settings.json`, `learning.json`, and `shell.json`.
- The files contain normalized words, word pairs/triples, learned casing, and seen message IDs, not full prompts. On POSIX the directory is `0700` and files are `0600`; the TUI writes atomically.
- Learning is enabled by default. `/complete off` stops suggestions and learning; prompts submitted while disabled are not backfilled when it is enabled again. Existing learned data remains until you clear it.
- `/complete clear` removes learned prose and shell n-grams; `/complete clear casing` removes learned casing only. Uninstalling with `--purge`/`-Purge` removes the OCX state root.
- Prompts containing high-confidence secret shapes or secret assignments are skipped, and secret-shaped tokens/long high-entropy tokens are filtered from learned data. This is defense in depth, not a guarantee that every possible passphrase is detected.
- Next-move suggestions after an assistant turn are ephemeral and are never written to disk. No prompt or completion candidate is sent to a model or API.

## Limits

OCX cannot prevent a user from pasting secrets into a prompt, approving a dangerous action, installing a malicious plugin, or sending source to a configured model provider. Those actions are governed by the user, the provider's policy and OCX permission prompts.
