# Baseline feature overlap

The full audit is maintained in [`docs/feature-matrix.md`](../feature-matrix.md). This file records the Phase 0 conclusion.

## Existing OpenCode capabilities that OCX does not rebuild

- agents and subagents, parallel/custom sessions
- MCP servers and tools
- plugins, skills and prompt slash commands
- permission prompts and hard policies
- session history, search, compaction
- git integration and worktrees
- terminal/background jobs and PTY
- LSP and formatters
- provider/model registry
- server/API, scheduler/automation
- image/media generation
- TUI and web/desktop UI

## Genuine gaps OCX addresses

1. Local voice input and optional speech output.
2. A persistent, incremental, project-wide structural index with impact confidence.
3. Opt-in project-scoped durable memory with provenance and deletion.
4. Deterministic local security scanning, policy profile, audit and truthful sandbox reporting.
5. A project-aware verification gate with evidence.
6. Evidence-based model recommendations and a reproducible evaluation harness.
7. Product identity, isolated storage, diagnostics and upstream tracking.

## Explicit non-goals

- another agent/orchestrator
- another session manager
- another permission manager
- another plugin/MCP manager
- a browser automation system
- a terminal manager
- a GUI or web dashboard
- a claim that the permission system is a sandbox

## Command collision

`update` already exists upstream as an alias of `upgrade`. OCX owns `ocx update` and keeps the native behavior at `ocx upgrade` and `ocx native update`. This is the only intentional command-surface collision and it is covered by a contract test.
