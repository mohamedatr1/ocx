# Privacy policy (product behavior)

This document describes what the software does. It is not a legal privacy notice for a hosted service; OCX has no hosted service.

## Default behavior

- **No telemetry.** OCX does not send usage data, identifiers, crash reports or feature flags.
- **No silent network access.** Voice, index, memory, verify, doctor, version, upstream status (offline mode), model list/recommend, and evaluation listing work locally.
- **No source upload.** Indexing, memory and quality checks do not transmit source code. The only source-related network path is the model provider the user configured in OpenCode, governed by that provider's policy and OpenCode's normal behavior.
- **No audio upload.** Voice input uses a local recognition engine. There is no cloud fallback. Audio is not retained after successful transcription unless the user explicitly enables retention.
- **Transcript upload is opt-in.** `voice.polish: "ai"` / `/voice polish on` sends only the transcript to the configured model provider for cleanup. It is off by default and can be disabled with `/voice polish off`.

## Data OCX stores

| Store | Location | Contents | Deletion |
| --- | --- | --- | --- |
| OCX config | Platform config dir under `ocx/` | User preferences, voice/model paths, update channel, audit settings | `ocx config reset`, manual deletion |
| Index database | Platform data dir under `ocx/` | Derived file metadata, symbols, references, lexical index | `ocx index clean` |
| Memory database | Platform data dir under `ocx/` | User-approved project knowledge | `ocx memory delete`, `ocx memory clean`, manual deletion |
| Audit log | Platform data dir under `ocx/log/` | Security event metadata, no prompts/secrets | `ocx security logs --clear` |
| Voice models | Platform data dir under `ocx/models/` | Downloaded model weights | `ocx voice remove-model` |
| Evaluation results | Platform data dir under `ocx/eval/` | Metrics and reports | `ocx eval clean` |
| Temporary audio | Platform temp dir under `ocx/` | Raw recordings during transcription | Deleted automatically; `ocx voice clean` for leftovers |
| Prompt-completion learning | Platform state dir under `ocx/completion/` | Normalized words, n-grams, casing, seen message IDs; no full prompts | `/complete clear`; uninstall `--purge` |

All paths are documented in `ocx doctor --json` (without private values).

## Data OCX never stores

- Provider credentials (those remain in OpenCode's credential store).
- Secret values detected by the scanner.
- Prompts or full transcripts as logs. Prompt completion stores only derived words/n-grams, under the OCX state root, and filters secret-shaped tokens and prompts.
- Raw audio after transcription without explicit consent.
- Memory records containing secrets.
- Source code outside the local index database.

## Network disclosures

Each network-capable command prints its destination and purpose:

- `ocx security deps --online` → `https://api.osv.dev` (package names and versions only; no source).
- `ocx upstream check` → the configured git remote (read-only refs).
- `ocx update --check` → the official OCX release endpoint, when configured.
- `ocx voice setup` → allowlisted model/binary hosts, with SHA-256 verification and archive path validation.
- TUI voice AI polish → the model provider configured in OpenCode; only the transcript is sent. This requires explicit opt-in and is never automatic.
- `ocx model benchmark` / `ocx eval run` → the model provider configured in OpenCode; prompts and task content are sent to that provider as part of running the agent. This is explicit and never automatic.

## User controls

- `ocx config` shows and edits OCX settings.
- `ocx security logs --clear` removes audit data.
- `ocx index clean`, `ocx memory clean`, `ocx voice clean` remove derived data.
- `ocx export`/`import` for memory and reports.
- Uninstall does not remove user data unless `--purge` is explicitly requested.

## Children and sensitive data

OCX is a developer tool. It does not knowingly collect personal data. Users are responsible for what they place in a project, a prompt or a memory record. Secret scanning and memory screening reduce accidental persistence but cannot guarantee detection.
