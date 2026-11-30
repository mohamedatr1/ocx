> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Verification and Engineering Intelligence Audit

> **P0 remediation status (2026-11-28):** the P0 findings in this audit were
> addressed in commit `adcbf26e04`; see [`P0_REMEDIATION.md`](P0_REMEDIATION.md).
> The findings below remain the historical audit baseline.

## What exists

- `ocx verify` detects Node/Bun, Python, Go, Rust, Java/Gradle, .NET and PHP
  projects and executes argv checks.
- `runCheck` uses a minimal environment allowlist (`safeEnvironment`), timeout,
  output caps, and records exit code, duration, truncation, stdout/stderr.
- Statuses: `passed`, `failed`, `skipped`, `not-applicable`, `not-verified`;
  `verificationOk` cannot pass a run with zero executed checks.
- `--changed`, `--staged`, `--impact` modes, secret/dependency summaries, JSON
  and redacted Markdown reports exist.
- Workflow state persists checkpoints, evidence, review, ownership conflicts and
  a completion gate.
- Existing tests cover real pass/fail, missing executables, timeouts, env leakage,
  auto-fix diffs, report redaction and completion rules.

## Confirmed integrity gaps

1. **Caller-asserted evidence.** `workflow done` accepts repeatable
   `--evidence <text>` and a single `--exit-code` (default `0`) and records it
   as command/test evidence. It does not execute that command, capture output,
   bind a commit/diff, or validate that the command belongs to the current tree.
   `overlay/packages/cli/src/commands/handlers/ocx/workflow.ts`,
   `src/workflow/state.ts`.
2. **No current-code binding.** Evidence entries contain an id, kind, summary,
   command/exit code and timestamp. There is no repository hash, dirty-state
   fingerprint, command output digest or environment. Evidence can be reused for
   a different code state.
3. **No stale-evidence invalidation.** Workflow completion checks evidence
   presence and latest pass per command string; it does not compare the code
   state or test artifacts.
4. **Partial runner integration.** Phase 6 report explicitly says the evidence
   gate is wired to the CLI `done` path, not the real agent runner or TUI.
5. **Impact analysis is heuristic.** Direct importers are confirmed only for
   resolved relative imports; references/test links are inferred by name/file
   convention, not type or coverage.

## What a reliable verification architecture needs

```text
change identity (HEAD + dirty diff digest + file hashes)
  -> selected checks (impact + explicit plan)
  -> executed command record (argv, cwd, env profile, start/end, exit, output digest)
  -> artifact/evidence store
  -> verdict linked to that identity
  -> stale when identity changes
```

Every result should be one of VERIFIED, FAILED, NOT VERIFIED, BLOCKED or
SKIPPED, with a reason and provenance. A successful test command proves only
that command on that tree; it does not prove the whole project.

## Recommendations

1. Add an `evidence execute` path that runs the command and records captured
   output; reject caller-provided exit codes for completion.
2. Add a `treeId` (HEAD + dirty diff digest), command hash, environment profile,
   artifact digest and timestamp to each record.
3. Invalidate evidence when `treeId` changes; never let a stale pass satisfy
   `completionReadiness`.
4. Store command output artifacts under the workflow directory with redaction
   and size caps.
5. Connect `impact` to verification selection and report `not-verified` for
   changed files with no relevant check.
6. Keep `skipped` and `not-verified` non-passing; add negative tests.

## Verdict

The quality gate itself is a solid **partial** foundation. The workflow evidence
layer is **not trustworthy enough for a "done" gate** until evidence is executed
or bound to a code identity. Do not market workflow completion as independent
verification yet.
