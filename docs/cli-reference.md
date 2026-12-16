> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-12-02):** engine `v2.4.3`, 278 OCX tests, release APK built and v2-signed, **INTERNAL VALIDATION READY — not production ready**. Historical artifact evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# CLI reference

Running `ocx` with no arguments launches the OCX terminal experience. Native engine commands keep their behavior except for the documented `update` name collision.

In the TUI, `/voice` opens the local voice menu and accepts direct subcommands such as `/voice dictate 15 fr`. `/ocx` runs any OCX command and shows its output; `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/model`, `/config` and `/upstream` are shortcuts for the corresponding command families. `/ocx activity` shows recent audit events and workflow checkpoints as plain text. Set `OCX_TUI_ACCESSIBLE=1` (or `ACCESSIBLE=1`) for text-only voice status and `/voice stop` hints.

Prompt completion is enabled by default: the composer shows a muted ghost-text word or next-word suggestion at the cursor, and `Tab` or `Right` accepts it. Next words come from bundled prompt phrases even without history and accepted next words add a trailing space for chaining. When an assistant turn finishes and the composer is empty, it also offers a short next-move prompt such as `Run the tests` or `Review the changes`, extracting the offered action when the assistant asks to proceed. `/complete` toggles the feature, `/complete on|off` sets it explicitly, `/complete shell on|off` controls shell-mode command completion, `/complete clear` forgets learned words and word pairs, `/complete clear casing` forgets learned capitalization, and `/complete status` reports whether the plugin found the composer and why a suggestion is unavailable. Predictions are local and never sent to a provider.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Success |
| 1 | Findings, failed checks, or a failed doctor/security gate |
| 2 | Usage, configuration, validation, or refused confirmation |
| 3 | Unavailable or not applicable (no index, no model, no update channel, no backend) |
| 130 | Interrupted |

`--json` output follows the same exit codes. Skipped or unverified checks are never treated as passing.

## Identity and diagnostics

```text
ocx version [--json]
ocx doctor [--full] [--json]
ocx update [--check] [--stage] [--rollback] [--yes] [--json]
ocx upstream status|check|changelog [--json]
ocx native <args...>
```

- `version` prints OCX version, upstream version, build, platform, runtime, update channel/endpoint and signature policy. `ocx --version` prints `1.0.0-rc.1 (engine 2.4.3)`; the native `opencode` build keeps its upstream version output.
- `doctor --full` adds database integrity and deeper checks; human output includes prioritized remediation commands.
- `update` checks the OCX release manifest by default (GitHub `latest`), or an explicit HTTPS manifest from `OCX_UPDATE_ENDPOINT`/`update.endpoint`. Signed manifests are required by default (`update.requireSignature: true`); the official channel embeds the project key and `--check` reports signature state and the platform artifact. Set `update.requireSignature: false` only for a self-hosted channel with another trust mechanism. The TUI exposes `/update`; the engine's updater is disabled in OCX mode.
- `upstream` reads `upstream.lock`; `check` queries the remote read-only and never merges.
- `native` forwards arguments unchanged to the native engine command surface.


## Remote

```text
ocx remote status [--json]
ocx remote start [--host <private-address>] [--json]
ocx remote stop [--json]
ocx remote pair [--remote] [--host <private-address>] [--yes] [--json]
ocx remote devices [--json]
ocx remote devices rename <device-id> <name> [--json]
ocx remote devices revoke <device-id> [--yes] [--json]
ocx remote devices revoke-all [--yes] [--json]
ocx remote logs [--limit <n>] [--json]
ocx remote doctor [--json]
ocx remote config [--set key=value ...] [--yes] [--json]
```

`pair` creates a single-use five-minute code and prints the QR, a copyable
`ocx://pair?...` link and a fallback code. The owner approves the requesting
device on the computer. `--remote` enables the maintained OpenTunnel route for
the companion only; it never exposes the engine port. `start` binds loopback
unless `--host` names a private address; `host=auto` prefers Tailscale, then a
private LAN address, then loopback. `doctor` lists candidate addresses, the
bind mode and live endpoint reachability. `stop` closes
the public and admin listeners and disables remote mode without touching the local
engine. `devices revoke` removes the device public key server-side; `revoke-all` does this for every device; `rename` changes only the display name. `config --set pairing=off` disables new pairing immediately in a running companion; `tunnel=on` requires consent or `--yes`. See
[remote/README.md](remote/README.md) and
[remote/SECURITY_MODEL.md](remote/SECURITY_MODEL.md).

## Voice

```text
ocx voice setup [--model tiny|base|small] [--profile lightweight|balanced|high_accuracy|custom] [--engine <path>] [--yes] [--json]
ocx voice status [--json]
ocx voice config [--json]
ocx voice profiles [--json]
ocx voice devices [--json]
ocx voice models [--json]
ocx voice vad [--yes] [--json]
ocx voice remove-model --id <id> [--yes] [--json]
ocx voice dictate [--seconds 10] [--device <id>] [--language <whisper-code>] [--model <id>] [--keep-audio] [--yes] [--json]
ocx voice transcribe --file <audio> [--language <whisper-code>] [--model <id>] [--json]
ocx voice diagnose [--seconds 5] [--device <id>] [--language <code>] [--model <id>] [--keep-audio] [--json]
ocx voice benchmark --manifest <json> [--limit <n>] [--model <id>] [--report <file>] [--json]
ocx voice speak [text...] [--file <path>] [--no-play] [--json]
ocx voice clean [--yes] [--json]
```

`setup` downloads checksum-verified speech and VAD models from Hugging Face and, where a pinned release exists, the whisper.cpp engine, then records the paths. Set `voice.enginePath` or `OCX_WHISPER_BIN` to use an existing engine. `dictate` records, transcribes locally, shows a preview and suggestions, and never submits. `diagnose` records a short sample, reports peak/RMS/clipping/silence and transcribes it. `benchmark` scores WER, CER, technical identifier accuracy and latency from a JSON manifest. VAD is used automatically at `voice.vadMinSeconds` (default 30 s) and can be disabled with `voice.vad: false`. In the TUI, `/voice` provides start/stop recording, microphone/language/model selection, `/voice polish on|off|status` for opt-in AI transcript cleanup with the selected model, retry/discard on failure, microphone diagnosis, and inserts a reviewed transcript into the composer.

## Project index

```text
ocx index build [--json]
ocx index update [--json]
ocx index status [--json]
ocx index search <query...> [--limit 20] [--json]
ocx index symbol <name> [--limit 20] [--json]
ocx index dependencies <path> [--json]
ocx index impact <path> [--json]
ocx index explain <path> [--json]
ocx index clean [--all] [--yes] [--json]
ocx index watch [--interval 2000] [--json]
```

`impact` labels direct importers as confirmed and lexical references/tests as inferred, and prints limitations. `watch` polls until interrupted.

## Project memory

```text
ocx memory enable|disable [--json]
ocx memory remember <content...> [--title <title>] [--category <category>] [--file <path>]... [--commit <sha>] [--verification unverified|verified|disputed] [--json]
ocx memory list [--category <category>] [--limit 50] [--json]
ocx memory search <query...> [--category <category>] [--json]
ocx memory show <id> [--json]
ocx memory propose <content...> [--title ...] [--category ...] [--confidence 0..1] [--evidence ...] [--expires-at <unix-ms>] [--json]
ocx memory proposals [--status proposed|approved|rejected] [--json]
ocx memory evaluate <id> [--json]
ocx memory compare <id> [--json]
ocx memory approve <id> [--note ...] [--yes] [--json]
ocx memory reject <id> [--note ...] [--yes] [--json]
ocx memory edit <id> [--title ...] [--content ...] [--category ...] [--verification ...] [--json]
ocx memory delete <id> [--yes] [--json]
ocx memory export [--file <path>] [--json]
ocx memory import <file> [--yes] [--json]
ocx memory stats [--json]
ocx memory clean --expired [--yes] [--json]
```

Categories: architecture, convention, constraint, bug, defect, dependency, deployment, testing, fact, discovery, other. Proposal approval is the only path that applies a proposed memory. Export v2 includes memories, proposals and revalidations; import applies only memory records.

## Workflows

```text
ocx workflow start <task...> [--json]
ocx workflow list [--json]
ocx workflow status <id> [--json]
ocx workflow checkpoint <id> [--phase ...] [--agent ...] [--file ...] [--progress ...] [--json]
ocx workflow done <id> <checkpoint> [--phase ...] [--evidence <command>] [--review-approved] [--json]
ocx workflow run <id> [--agent codex] [--file ...] [--max-attempts 3] --yes --approve-destructive [--json]
ocx workflow integrate <id> <checkpoint> [--result ...] [--json]
ocx workflow cancel <id> [--json]
ocx workflow resume <id> [--phase ...] [--json]
```

`run` refuses to start without `--yes`. It executes the experimental Codex CLI adapter, records checkpoint status, applies bounded retry/no-progress policy and never commits or resets. Failed external runs are reported as failed.

## Security

```text
ocx security secrets [path...] [--staged] [--changed] [--all] [--json]
ocx security deps [--online] [--json]
ocx security status [--json]
ocx security audit [--online] [--live] [--json]
ocx security logs [--limit 50] [--clear --yes] [--json]
ocx security report [--file <path>] [--online] [--json]
ocx security sandbox [--verify] [--json]
ocx security server [--live] [--json]
ocx security profile show|status|install|uninstall [--yes] [--json]
```

- `secrets` never prints values. Exit 1 on findings.
- `deps` is offline by default; `--online` sends package names/versions to OSV.
- `audit` exits 1 for high/critical findings.
- `sandbox` reports `verified`, `unavailable`, `misconfigured`, or `not-requested`. Detection is not proof.
- `server` flags non-loopback listeners/unauthenticated exposure; `--live` inspects listening TCP sockets.
- `profile install` edits the global engine config with a backup; `uninstall` removes only exact OCX-owned rules.

## Verification

```text
ocx verify [--changed|--staged] [--security] [--format default|json|markdown] [--report <file>] [--fix] [--dry-run] [--timeout <ms>] [--yes]
```

Non-interactive use requires `--yes`. `--dry-run` prints the plan without executing. `--fix` runs only detected fix scripts, bounded by config, and never commits/pushes.

## Models

```text
ocx model list [--json]
ocx model recommend [--task <category>] [--limit 5] [--json]
ocx model profiles [--json]
ocx model benchmark [--model provider/model]... [--runs 3] [--timeout <ms>] [--json]
ocx model config [--json]
```

Recommendations use live model metadata and recorded measurements. Costs are labelled estimates. Automatic switching is off by default.

## Evaluation

```text
ocx eval list [--json]
ocx eval inspect <task> [--json]
ocx eval run --model <provider/model> [--task <id>]... [--keep] [--timeout <ms>] [--json]
ocx eval compare [--json]
ocx eval report [--file <path>] [--json]
ocx eval clean [--yes] [--json]
```

`eval run` requires an explicit model and writes results to the OCX data directory. Tasks run in temporary isolated workspaces; token/cost metrics are `null` when the provider output does not contain them.

## Configuration

```text
ocx config show [--json]
ocx config get <key> [--json]
ocx config set <key> <json-value> [--json]
ocx config init [--json]
ocx config reset [--yes] [--json]
```

## Native commands

All upstream commands remain: `upgrade`, `uninstall`, `acp`, `api`, `debug`, `auth`, `login`, `mcp`, `plugin`, `models`, `stats`, `mini`, `run`, `session`, `service`, `reload`, `machine`, `pair`, `serve`. The native `update` alias is available only through `ocx native` because OCX owns `ocx update`.
