> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# CLI and Developer Experience Audit

## Surface

OCX exposes a broad command tree (`overlay/packages/cli/src/commands/ocx.ts`):
`doctor`, `version`, `update`, `upstream`, `index`, `memory`, `security`,
`verify`, `workflow`, `voice`, `model`, `eval`, `config`, `remote`, `native`
and TUI integrations.

**Verified locally:** `ocx version --json`, `ocx doctor --full --json`,
`ocx security secrets`, `ocx index status --json`, `bun run check`, and
`bun run acceptance` execute successfully. JSON output is available on the
inspected commands.

## Strengths

- Consistent explicit flags (`--json`, `--yes`, `--format`), exit-code classes
  in `util/errors.ts`.
- Non-interactive confirmations for destructive operations.
- Quality gate prints exact argv and never treats skipped as passed.
- Native escape hatch for upstream commands.
- Wide documentation set and shell completion support.

## Gaps

1. **Private host types leak through the CLI.** `_run.ts` imports upstream
   `Runtime`/`Spec`; command registration is seven chained patches. Help and
   error behavior can change with upstream.
2. **Stale/contradictory documentation.** CLI/security/remote docs disagree on
   remote listeners, shell routes, native mode and artifact hashes.
3. **Some commands are evidence-light.** `workflow done` accepts asserted
   evidence; model/router commands are partial; `ocx understand` (project
   summaries) is absent.
4. **Android is not a CLI surface but is part of DX.** It has no physical
   validation, accessibility matrix or reproducible performance budget.
5. **No command-level compatibility matrix** that runs every family against a
   clean checkout and a foreign project in CI.
6. **Error/diagnostic consistency** needs a systematic test: exit codes, JSON
   error shape, redaction, and no stack traces in user output.

## DX recommendations

- Add a command contract snapshot (help + JSON schema + exit code) to CI for
  every OCX family.
- Document every remote exposure and command capability in one policy page.
- Add `ocx doctor --json` examples and a machine-readable diagnostics schema.
- Provide `ocx benchmark` or document `bun run bench`/`context:bench` as the
  supported performance interface.
- Keep the CLI surface stable; do not add commands before the adapter boundary
  and evidence semantics are fixed.
