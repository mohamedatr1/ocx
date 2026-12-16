> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-12-02):** engine `v2.4.3`, 278 OCX tests, release APK built and v2-signed, **INTERNAL VALIDATION READY — not production ready**. Historical artifact evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# Quick start

```sh
ocx
```

runs the OCX terminal experience. Everything below is additive.

## 1. Check the installation

```sh
ocx version
ocx doctor
ocx doctor --json
```

`doctor` checks runtime, paths, storage, index/memory databases, voice tools, security settings and sandbox status without printing private values.

## 2. Audit secrets before you share a screen

```sh
ocx security secrets            # tracked files (or a walk outside git)
ocx security secrets --staged
ocx security secrets --changed
```

Findings show the rule, file, line and a fingerprint. The value is never printed.

## 3. Index the project

```sh
ocx index build
ocx index status
ocx index search "payment validation"
ocx index symbol UserService
ocx index impact src/auth/login.ts
```

The index respects `.gitignore`, skips binaries, generated directories and sensitive files (`.env`, keys, credentials), and lives in an OCX-owned SQLite database.

## 4. Record a project decision

```sh
ocx memory enable
ocx memory remember "Sessions are stored in SQLite, not Postgres" --category architecture --verification verified
ocx memory search sqlite
ocx memory list
```

Memory is opt-in, project-scoped, and rejects secret-like content.

## 5. Verify a change

```sh
ocx verify --dry-run          # show the detected checks
ocx verify --yes              # run them with evidence
ocx verify --changed --yes    # record changed files and run the checks
ocx verify --security --yes   # include secret/dependency checks
```

A skipped check is never reported as passed.

## 6. Voice (local)

```sh
ocx voice status
ocx voice devices
ocx voice setup --model base
ocx voice transcribe --file sample.wav --language en
```

`dictate` needs a working microphone and a whisper.cpp engine. The transcript is previewed and never submitted automatically. In the TUI, use `/voice start` and `/voice stop`; `/voice` also opens a menu to choose the microphone and any Whisper language code. See `docs/voice.md`.

## 7. Security profile (optional)

```sh
ocx security profile show
ocx security profile install
```

This edits the user's global engine config additively, after a backup, and can be removed with `ocx security profile uninstall`. It is a prompt/policy profile, not a sandbox.

## 8. Prompt completion (TUI)

The TUI composer shows local ghost-text suggestions while you type:

- the rest of the current word, e.g. `impl` → `implement`;
- a likely next word from bundled phrases, e.g. `I want ` → `to` or `run the ` → `tests`;
- a next-move prompt after an assistant turn finishes, e.g. `Review the changes` or `Run the tests`.

Press `Tab` or `→` to accept, or keep typing to ignore it. Accepted next words add a trailing space so suggestions can be chained. Everything is local; no model or API call is made.

```text
/complete                  toggle prompt completion
/complete status           show composer detection and the current next-move suggestion
/complete clear            forget learned words and word pairs
/complete clear casing     forget learned capitalization
```

See `docs/cli-reference.md` for all options.

## 9. Native escape hatch

`ocx update` is OCX-owned. The native upgrade behavior remains available as `ocx upgrade`, and scripts that need the original command surface can use:

```sh
ocx native <args...>
```

`ocx native` runs the same binary with OCX commands disabled and the native `update` alias restored.
