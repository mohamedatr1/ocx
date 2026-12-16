# Troubleshooting

Start with:

```sh
ocx doctor --full --json
```

It reports runtime, paths, storage writability, database integrity, index/memory status, voice tools, security settings and sandbox status, followed by safe "Next steps" commands. It never prints secret values.

## Build fails with `ENOSPC`

The CLI build installs native packages for every target. If the system drive has little free space, Bun's cache/temp can fill. Set `BUN_INSTALL_CACHE_DIR`, `TEMP` and `TMP` to a drive with space, or run the local build with `--skip-install` (already used by `bun run build:ocx`). Release CI must run the full install.

## `@opencode/app#typecheck` fails on Windows

`packages/app/src/custom-elements.d.ts` is tracked as a symlink. Without Windows symlink privilege, Git writes the target as text and TypeScript fails. Enable Developer Mode/admin symlink rights or checkout with real symlinks. The CLI and OCX package typechecks are independent.

## `ocx index build` indexes the wrong project

The index uses the git top-level directory when inside a repository. A fixture nested inside the OCX repository will index the whole repo. Run the command from the intended project root or outside the parent repo.

## `ocx verify` refuses to run

Non-interactive sessions require `--yes`. Run `ocx verify --dry-run` first to see the exact commands. If no checks are detected, add a supported script or run the project's own commands; OCX does not invent checks.

## A skipped check is reported as skipped

That is intentional. A missing executable, unsupported ecosystem or timeout is never a pass. Install the tool or run the check manually and attach evidence.

## Voice says the engine/model/recorder is missing

- Engine: install whisper.cpp and set `voice.enginePath` or `OCX_WHISPER_BIN`.
- Model: `ocx voice setup --model base`.
- Recorder: install `ffmpeg` (Windows/macOS) or `alsa-utils`/PipeWire tools (Linux). `ocx voice devices` lists detected inputs.
- No audio device: check OS microphone permissions; on Windows DirectShow must see the device.

## `security secrets` finds a false positive

The scanner uses conservative rules but cannot know your placeholders. Do not paste the value in an issue. Add the path to `.gitignore` or adjust the scanner rules with a test. Allowlisted placeholder prefixes include `example`, `sample`, `dummy`, `test`, `fake`, `changeme`, `redacted`, `your_`, long `x` runs, `*`, zeros and ellipses.

## `security profile install` changed my engine config

It appends exact OCX-owned rules to `permissions` and `policies`, creates a backup under `<OCX data>/backups`, and preserves unknown keys. Use `ocx security profile uninstall` to remove only those exact rules. Review `ocx security profile show` before installing.

## Server exposure finding

Set `OPENCODE_SERVER_PASSWORD` for any non-loopback server, bind to loopback, or stop the server. OCX never starts a server for its own commands.

## Update check fails

OCX checks its own signed release channel at
`https://github.com/mohamedatr1/ocx/releases/latest/download/update-manifest.json`.
A release must upload `update-manifest.json` and the flat `update-assets/*` files for this to work. To use a mirror,
set `update.endpoint` to a trusted HTTPS update manifest; do not point it at an
untrusted mirror. `ocx update --check` reports the endpoint, channel, artifact
and signature state. upstream releases are never offered or installed by OCX.

## Database error

OCX does not silently reset a corrupt database. Stop the command, back up the file, run `ocx doctor --full`, and inspect the reported error. Index databases can be rebuilt; memory databases should be exported/backed up first.

## Logs

- OCX audit log: `ocx security logs` (metadata only).
- Engine logs: use the native `--print-logs`/`ocx debug paths log` behavior; OCX does not change them.

## Reporting a bug

Include `ocx version --json`, `ocx doctor --json` (review paths for private information), the exact command, exit code and redacted output. Never paste credentials, raw audio, transcripts or private source.
