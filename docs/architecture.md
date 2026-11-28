# OCX architecture

## Summary

OCX is a thin, independently maintained extension layer around the upstream OpenCode CLI. The agent engine, session engine, provider system, MCP system, permissions, LSP integration, plugin system and TUI remain upstream code. OCX adds:

- a product identity (`ocx`) and native passthrough;
- isolated OCX configuration and storage;
- local voice input;
- local prompt completion in the TUI;
- a local project index and project memory with review-only proposals;
- durable workflow checkpoints and a bounded external runner;
- security scanning and policy integration;
- a project verification gate;
- model recommendations and an evaluation harness;
- diagnostics and upstream tracking.

OCX does not add a GUI or web dashboard. The optional OCX Remote companion adds
a signed remote-control listener plus a loopback admin listener when explicitly
started; it is off unless the user runs `ocx remote start`.

## Process model

`ocx` is a compiled Bun executable containing:

1. the upstream CLI and TUI, plus OCX-injected core/plugin/branding changes;
2. OCX command nodes registered in the same Effect CLI command tree;
3. OCX services in the `@opencode/ocx` workspace package.

`ocx native` restores upstream `/pair` and the upstream logo and skips OCX TUI
plugins/core hooks via `OCX_NATIVE=1`. A plain build from the patched source is
still an OCX build, not a separately compiled native artifact; the native-build
decision remains a Phase 1 item. See `docs/OCX_PHASE1_REPORT.md`.

OCX commands run in-process. They do not spawn a wrapper around a second copy of OpenCode. Commands that need the OpenCode server use the same `ServerConnection`/client path as native commands. Commands that need to run project tools spawn child processes with argument arrays.

## Package boundaries

```
packages/cli
  src/commands/commands.ts        upstream command tree + OCX command nodes
  src/commands/ocx.ts             OCX spec definitions (adapters only)
  src/commands/handlers/ocx/*     OCX command handlers (adapters only)
  src/ocx/complete/*              builtin TUI prompt-completion plugin and predictors
  src/ocx/tui.tsx                 OCX TUI plugin/commands (voice, pairing, palette)
  src/remote/*                    signed remote server, service, store, tunnel
  src/index.ts                    handler bindings

packages/ocx
  src/paths.ts                    platform directories, OCX namespace, env overrides
  src/config.ts                   OCX config schema, defaults, JSONC load/write
  src/version.ts                  OCX version/build/upstream version
  src/util/*                      process, filesystem, JSONC, git, output, errors
  src/storage/*                   SQLite open, migrations, integrity, backup
  src/security/*                  redaction, secrets, deps, profile, audit, sandbox, server
  src/index/*                     ignore, symbols, store, builder, query
  src/memory/*                    store, service, proposals, export
  src/workflow/*                  durable state, bounded runner
  src/quality/*                   detection, runner, report
  src/models/*                    recommendation engine
  src/eval/*                      corpus, runner
  src/voice/*                     wav, capture, whisper, models, code-aware, tts
  src/diagnostics/*               doctor
  src/upstream/*                  lock and git tracking
```

Dependency direction: `cli → ocx → schema/util` (only where needed). `ocx` services must not import `cli`, `server` or `core` internals. The CLI model adapter uses the existing core models-dev snapshot export for a local fallback; that is a CLI-layer dependency, not an OCX service coupling.

## Data isolation

OCX uses its own namespace and never redirects `XDG_*` globally:

| Purpose | Default |
| --- | --- |
| config | `$XDG_CONFIG_HOME/ocx` or `~/.config/ocx` |
| data | `$XDG_DATA_HOME/ocx` or `~/.local/share/ocx` |
| state | `$XDG_STATE_HOME/ocx` or `~/.local/state/ocx` |
| cache | `$XDG_CACHE_HOME/ocx` or `~/.cache/ocx` |
| temp | `os.tmpdir()/ocx` |

Overrides: `OCX_CONFIG_DIR`, `OCX_DATA_DIR`, `OCX_STATE_DIR`, `OCX_CACHE_DIR`, `OCX_TMP_DIR`, `OCX_DB`, `OCX_INDEX_DB`, `OCX_MEMORY_DB`, `OCX_HOME`. No directory is created at module import time; commands create what they need.

OpenCode paths are discovered for diagnostics and optional integration only:

- config: `~/.config/opencode` (or `OPENCODE_CONFIG_DIR`), files `opencode.json(c)` and `.opencode/opencode.json(c)`;
- data: `~/.local/share/opencode`, DB `opencode.db` / `opencode-<channel>.db` (or `OPENCODE_DB`);
- state: `~/.local/state/opencode`, service file `service[-channel].json`;
- cache: `~/.cache/opencode`, bin under `cache/bin`;
- CLI/TUI settings: `<opencode config>/cli.json`, plugin list key `plugins`.

OCX does not generally write OpenCode configuration, data or state. It may read
these paths for diagnostics/integration and migrates legacy completion-learning
state; that exception is documented in the evolution audit.

## Storage

All OCX state is SQLite (`bun:sqlite`):

- `index.db` — projects, files, symbols, imports, references, FTS5 tables.
- `memory.db` — projects, memories, FTS5 table.
- `ocx.db` — reserved for settings/metadata if needed; currently config is file-based.

Every database:

- sets `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`, `synchronous=NORMAL`;
- records `schema_version` in a metadata table;
- applies migrations in a transaction, backing up the file first;
- exposes `PRAGMA quick_check` for doctor;
- never silently resets a corrupt database.

FTS5 is probed at initialization; if unavailable, the command fails with an actionable error. Queries are parameterized; FTS input is sanitized into quoted tokens.

## Indexing pipeline

1. Resolve the project root (git top-level or current directory).
2. Enumerate files:
   - git repository: `git ls-files -z -co --exclude-standard` (tracked + untracked, ignoring `.gitignore`);
   - otherwise: recursive walk with built-in excludes and a gitignore-style matcher.
3. Reject: symlinks, submodules outside root, binary files, files over the size cap, sensitive names (`.env*`, keys, credentials), OCX/OpenCode data roots.
4. Detect language by extension.
5. Hash content (SHA-256) and compare with stored metadata.
6. Extract:
   - imports/exports (language-specific patterns);
   - declarations (function, class, interface, type, enum, const, def, func, fn, struct, impl, trait, method);
   - lexical references to known identifier names;
   - JS/TS calls are parsed with Babel; other languages use heuristic call
     relationships only when the callee name matches a symbol and the target file
     is unambiguous.
7. Store relationships with `confidence = confirmed | inferred | unknown`.
8. Write content to FTS for files under the cap.
9. On deletions: remove rows; on renames: reuse rows when the content hash matches a missing path.
10. Record index metadata (schema version, root, timestamp, file count, duration).

`impact` reports direct importers (confirmed), symbols referenced by name (inferred), related test files by naming convention, and relevant config files, plus an explicit limitations section.

## Memory

Memory is opt-in. A memory record has: id, project key, category, title, content, created/updated timestamps, source, optional file references, optional commit hash, verification status, confidence, optional expiry. Writes are screened for secrets. Search is FTS5 with category and file filters, scoped by project key. Retrieved records are labelled as untrusted stored information when surfaced to the agent.

Proposals live in a separate table and never affect retrieval until owner approval. The review path is observe → propose → evaluate → compare → approve/reject → apply. Compare is deterministic token overlap; export format v2 includes memories, proposals and revalidations, while import applies only memory records.

## Security

- Redaction is a single module used by all output paths.
- Secret scanning works on tracked/staged/changed files and explicit paths; it never prints values.
- Dependency scanning parses lockfiles locally and optionally queries OSV with package names/versions only.
- The optional security profile is expressed in OpenCode's existing `policies` and `permissions` keys, installed additively with a backup.
- Audit logging is local JSONL, redacted, rotated and bounded.
- Sandbox detection reports `verified`, `unavailable`, `misconfigured`, or `not-requested`; verification requires an actual OS-level check.
- Server checks inspect configuration and bind information. The optional OCX
  Remote command starts its own signed listener and a loopback admin listener
  only when explicitly requested; other OCX commands add no listeners.
- Remote routes are checked server-side against method-aware capabilities after
  device signature, nonce and host-policy scope validation. `files` grants read
  and write only; deletion needs the non-default `delete` scope.

## Quality gate

Detection maps project files to check commands. Execution uses `Bun.spawn` with `cmd` and `argv`, cwd inside the project, timeout, output caps and a minimal environment. Results are classified as `passed`, `failed`, `skipped`, `not-applicable`, `not-verified`; only a zero exit with a completed run is `passed`. Auto-fix is opt-in, bounded, diff-previewed, and never commits or pushes.

## Voice

- Capture: platform adapter (`ffmpeg` DirectShow/AVFoundation, `arecord`/`parecord` on Linux). Missing tools produce actionable diagnostics.
- Conversion: WAV parser and a 16 kHz mono converter; `ffmpeg` used when available for non-PCM inputs.
- Recognition: local `whisper.cpp` CLI with a verified model. No cloud fallback.
- Preview: transcript (raw + corrected suggestions) is shown; the user pastes manually. Nothing is submitted automatically.
- Cleanup: temporary audio is deleted after transcription unless retention is explicitly enabled.
- Code-aware correction: suggestions only, using index symbols; uncertain changes are shown, never silently applied.
- TTS: optional Piper integration; disabled unless a binary and voice model are configured.

## Prompt completion

The `ocx.complete` builtin TUI plugin is registered through the public TUI plugin API. It does not patch the upstream composer:

- `prompt.footer` is used only as a stable anchor to locate the active `TextareaRenderable`;
- ghost text is painted after the cursor in the renderer's post-process step;
- `Tab` and `Right` are bound only while a suggestion is visible;
- acceptance edits the focused editor through its public API and never submits.

The plugin uses a bundled spoken-English frequency list, a curated software-term prior and bundled prompt-phrase bigrams/trigrams. It also learns words, word pairs and casing from the open session's user messages and shell messages. No prompt text or completion candidate leaves the machine. Next-move prompts after a successful assistant turn are derived locally from the last message text and tool activity, with no model call.

The same TUI plugin provides `/ocx activity`, a plain-text projection of recent
redacted audit events and workflow checkpoints. `OCX_TUI_ACCESSIBLE=1` switches
the recording footer to text-only status; failed commands show a `/ocx doctor`
recovery hint.

## Distribution

The build parameterizes the CLI binary name and build defines. `ocx` is compiled with the same pipeline as `opencode`, from a clean tagged commit, with SHA-256 checksums and an SBOM. Installers verify artifacts; updates are staged and reversible; uninstalling never removes user data by default.
