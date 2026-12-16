> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, **INTERNAL VALIDATION READY — not production ready**. Canonical evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# OCX feature matrix

Baseline: engine v2.4.3, commit `4e517ca4987fd57daffef1b47dd16c31c165b114`. This matrix decides what OCX builds and what it must not rebuild. Source references come from the pinned checkout.

## Existing upstream engine capabilities that OCX uses as infrastructure

| Capability | Where it lives | OCX decision |
| --- | --- | --- |
| Agent loop, tools, sessions | `packages/core/src/session/**`, `packages/core/src/tool/**` | Use unchanged. Never reimplement. |
| Providers and models | `packages/core/src/provider.ts`, `packages/core/src/model.ts`, `packages/core/src/models-dev.ts` | Read through the existing server/client API. Do not build a competing provider registry. |
| Permissions | `packages/schema/src/permission.ts`, `packages/core/src/permission.ts` | Extend only through the existing `permissions` ruleset. |
| Hard policy | `packages/schema/src/config/policy.ts`, `packages/core/src/managed-policy.ts` | Reuse `policies` for optional OCX hard denies. |
| MCP | `packages/core/src/mcp/**` | Do not manage MCP servers. Security can report configured servers. |
| Plugins and skills | `packages/plugin/**`, `packages/core/src/skill/**` | Do not install or manage. Integrate an optional TUI plugin only if needed and with explicit consent. |
| Commands (prompt slash commands) | `packages/schema/src/config/command.ts`, core command registry | Not the CLI command surface; do not confuse the two. |
| Context compaction | `packages/core/src/session/compaction*` | Memory supplements it; do not replace it. |
| Git and worktrees | `packages/core/src/vcs/**`, `packages/core/src/worktree/**` | Read git state for indexing/verify; do not implement a worktree manager. |
| LSP | `packages/core/src/lsp/**` | Index does not replace LSP; no code navigation UI. |
| Terminal/background jobs | `packages/cli`, `packages/core/src/pty/**` | Do not build a terminal manager. |
| Scheduled automation | `packages/core/src/automation/**` | Not an OCX feature. |
| Server/API | `packages/server/**`, `packages/protocol/**` | Use existing endpoints. Do not add listeners. |
| Stats/usage | `packages/cli/src/commands/handlers/stats.ts`, `packages/core/src/session/stats.ts`, DB tables `session_v2`, `session_message`, `session_part`, `event` | Model routing can consume real usage data; do not build a parallel stats store. |
| TUI | `packages/tui/**` | Reuse. Only add a composer insertion capability if no safe public API exists, and keep it optional. |

## Proposed OCX features

### 1. Identity, passthrough and diagnostics

- **Existing:** a complete native CLI command tree in `packages/cli/src/commands/commands.ts`; root name via `OPENCODE_CLI_NAME`; handlers in `packages/cli/src/index.ts`; global paths in `packages/util/src/global.ts`.
- **Public API:** none for adding argv commands. `Runtime.handlers` is internal to the CLI package.
- **Missing:** an `ocx` command identity, a documented name-collision policy, an OCX version/upstream version report, a diagnostic command, and storage isolation.
- **OCX value:** makes the fork a product and gives users a supported way to check their installation.
- **Core change:** yes, minimal and additive: add OCX spec nodes and handler bindings; parameterize the build binary name.
- **Risks:** duplicate command names (`update`), accidental change to native argument parsing, startup overhead. Mitigate with contract tests and a `native` escape hatch.

### 2. Upstream tracking

- **Existing:** git history and tags; no product command for tracking the pinned upstream.
- **Missing:** a machine-readable `upstream.lock`, status/check/changelog commands, and a documented sync process.
- **OCX value:** maintainability as upstream evolves.
- **Core change:** no. Operates on the source checkout with read-only git commands.
- **Risks:** network fetch in `check` must be explicit; never merge automatically.

### 3. Local voice intelligence

- **Existing:** no local speech recognition or microphone capture in the CLI. Upstream has media/image capabilities and MCP integrations, but voice input is not a native feature.
- **Public API:** the TUI plugin API exposes keymaps, commands, dialogs, routes, slots, storage and the renderer's focused editor. OCX uses that editor for reviewed transcript insertion without patching the composer.
- **Missing:** local capture, local transcription, preview/confirmation, code-aware transcript correction, optional local TTS.
- **OCX value:** private input for coding tasks, including Arabic/English/French, without a paid service.
- **Core change:** ideally none. If composer insertion is unsupported, provide a terminal dictation workflow that prints the transcript for explicit paste; do not rely on undocumented internals.
- **Risks:** platform capture dependencies (`ffmpeg`/`arecord`), model size/licensing, false claims about dialect support, accidental submission, audio retention. Mitigate with explicit consent, temp cleanup, and per-platform diagnostics.

### 4. Codebase intelligence

- **Existing:** LSP, ripgrep tooling, file reads, `Bash`, and session search. These answer point queries; they do not persist a project-wide symbol/dependency snapshot.
- **Missing:** an incremental, local, queryable index with `search`, `symbol`, `dependencies`, `impact` and `explain`.
- **OCX value:** fast structural context across sessions and languages, with explicit confidence labels.
- **Core change:** no. A separate SQLite database under the OCX data root.
- **Risks:** pretending heuristic references are confirmed; indexing secrets or ignored files; path traversal; large-repo performance. Mitigate with `.gitignore`/git enumeration, sensitive-file exclusion, realpath containment, file-size caps, and `confirmed`/`inferred`/`unknown` labels.

### 5. Persistent project memory

- **Existing:** session history and compaction. Neither is project-scoped durable knowledge with explicit provenance and deletion.
- **Original gap:** categorized, searchable, project-isolated memory with export/import, provenance, verification status and expiry.
- **Implemented:** proposal lifecycle Observe → Propose → Evaluate → Compare → Approve/Reject → Apply; provenance, confidence, project scope, expiry, review notes, export v2 and revalidation deletion.
- **OCX value:** decisions and constraints survive sessions without replaying transcripts.
- **Core change:** no. Separate SQLite database and CLI commands.
- **Risks:** secret persistence, cross-project leakage, prompt injection from stored text. Mitigate with opt-in, secret rejection, project keys, labels, and explicit user approval.

### 6. Security guardian

- **Existing:** a permission prompt system and hard policies; upstream `SECURITY.md` states there is no sandbox. Server mode supports optional Basic Auth via `OPENCODE_SERVER_PASSWORD`.
- **Original gap:** secret scanning, dependency vulnerability scanning, a conservative optional profile, audit logging, sandbox capability detection, server exposure checks, update integrity checks.
- **Implemented:** fine-grained remote capabilities (`fs.read`, `fs.write`, `fs.delete`, `shell.exec`, `network.fetch`, `session.control`, `model.switch`), method-aware route checks, non-default `delete` scope and host-policy scope filtering.
- **OCX value:** deterministic security checks and truthful reporting around the agent, without pretending the permission system is a sandbox.
- **Core change:** no. Read existing config and DBs; write only OCX-owned files and an explicitly installed profile.
- **Risks:** false positives, secret leakage in scanner output, claiming isolation, altering user policy unexpectedly. Mitigate with redaction, opt-in profile edits, backups, and exact capability statuses.

### 7. Autonomous quality gate

- **Existing:** users can run tests manually; agents can run commands through tools. No project-aware verification command with evidence reports.
- **Missing:** ecosystem detection, relevant check discovery, safe argv execution, changed/staged modes, machine-readable evidence, bounded auto-fix.
- **OCX value:** reproducible verification of agent-produced changes without another agent.
- **Core change:** no. Executes project commands via `Bun.spawn` with argv arrays.
- **Risks:** running malicious project scripts, infinite retries, discarding user changes, false "passed" claims. Mitigate with explicit consent/`--yes`, timeouts, diff capture, bounded retries, and `passed/failed/skipped/not-applicable/not-verified` vocabulary.

### 8. Intelligent model router

- **Existing:** model/provider catalog and availability through `GET /api/model`; usage/cost in session stats; model metadata in `Model.Info` (context, cost, capabilities, variants).
- **Missing:** task-category recommendations backed by recorded measurements; explainable routing; dry-run.
- **OCX value:** choose models with evidence instead of marketing names.
- **Core change:** no. Reads the live model list and stores OCX benchmark results in its own database.
- **Risks:** fabricated benchmark/cost claims, sending source to a different provider automatically. Mitigate with opt-in switching, dry-run default, explicit data provenance, and "estimate" labels.

### 9. Agent evaluation lab

- **Existing:** no reproducible agent evaluation harness in the CLI.
- **Missing:** deterministic task corpus, isolated workspaces, metrics, comparison, machine-readable reports.
- **OCX value:** measures OCX/upstream agent and model changes on real tasks.
- **Core change:** no. Uses `ocx run` as the execution engine inside temporary workspaces.
- **Risks:** executing untrusted benchmark code on the host, irreproducible scores, fabricated token/cost data. Mitigate with explicit consent, temp isolation, timeouts, recorded environment, and nullable metrics.

### 10. Environment intelligence (later phase)

- **Existing:** `ocx doctor` will cover installation diagnostics; upstream has runtime/LSP diagnostics.
- **Missing:** project toolchain conflict analysis and reproducibility report.
- **Decision:** defer until the primary systems are stable. Document as planned, not implemented.

### 11. Prompt completion

- **Existing:** the TUI prompt has slash/mention autocomplete, but no inline ghost-text completion or follow-up prompt suggestion.
- **Implemented:** builtin `ocx.complete` TUI plugin with word completion, bundled next-word phrases, learned session n-grams, contextual next-move prompts, `Tab`/`Right` acceptance, and `/complete` controls. It uses only public editor/renderer APIs and the `prompt.footer` slot.
- **Evidence:** 200 CLI completion/command tests across 11 files and portable TUI prompt-completion tests pass; `1.0.0-rc.1` six-target artifacts are signed and CI is green on all six native runners. The upstream composer was not patched.
- **Status:** included in the published `1.0.0-rc.1` pre-release.
- **Risks:** noisy or stale suggestions, key conflicts with session interrupt, and learned-history privacy. Mitigations: confidence thresholds, suggestion scope limited to the end of the draft or empty composer, no `Escape` binding, local-only storage, and `/complete clear`.

## Name-collision policy

The native command tree already uses `update` as an alias of `upgrade` (`packages/cli/src/commands/commands.ts`). OCX owns `ocx update` for OCX releases. Resolution:

1. `ocx update` is OCX-owned.
2. Native upgrade remains available as `ocx upgrade` with all native flags.
3. `ocx native <args...>` re-enters the native command surface with OCX commands disabled, for scripts that require the original `update` alias or any future conflicting name.
4. The conflict is detected during upstream synchronization by a contract test that asserts every native command name/alias is either preserved or documented in this file.

## TUI integration decision

The public TUI plugin API at v2.4.3 provides keymaps, commands, dialogs, routes, slots and storage. OCX registers `/complete`, `/voice` and the other OCX command families as TUI slash commands. `/ocx activity` projects recent audit events and workflow checkpoints as plain text; `OCX_TUI_ACCESSIBLE=1` hides waveform bars and keeps voice status textual. Failed commands show a `/ocx doctor` recovery hint. Dictation uses the renderer's focused editor for reviewed transcript insertion after an editable preview, without patching the composer. Prompt completion uses the same public editor and renderer APIs plus the `prompt.footer` slot to find the composer and paint ghost text after the cursor; after a successful assistant turn it offers a local next-move prompt in an empty composer. It never edits the draft until `Tab` or `Right` accepts the suggestion. `/ocx` runs command families through the same binary; activation is left to the terminal so a running TUI is never replaced underneath itself.
