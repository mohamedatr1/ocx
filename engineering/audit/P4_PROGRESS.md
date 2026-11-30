> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P4 Progress — Durable Workflow and Orchestration

Date: 2026-11-28  
Code: workflow runner core plus `ocx workflow run`  
Release source: `d47d00805b`; host SHA-256: `f5f77708951a2fffa936e98b6f197b16767de82b6f1b845b9ca925d4ba7fd1db`  
Status: **core complete; external Codex adapter execution is opt-in and not CI-verified**

## Delivered

1. Workflow state remains the durable source of truth: start, list, status,
   checkpoint, done, integrate, cancel, resume.
2. File ownership conflicts are rejected before a checkpoint is added and again
   before an external runner starts.
3. `workflow/runner.ts` adds bounded attempts, retry delay, no-progress/failure
   stopping, host cancellation, adapter lifecycle cleanup and checkpoint status.
4. `ocx workflow run ID --agent codex --yes` executes the experimental Codex CLI
   adapter only after explicit approval. It does not commit, reset, or perform
   destructive actions; the host retains that control.
5. TUI help lists the new command.

## Acceptance evidence

- `workflow/runner.test.ts`: success, bounded failure, host cancellation.
- Existing workflow state tests cover resume, checkpoints, evidence freshness
  and ownership conflicts.
- Mock adapter tests do not prove that a real Codex account/model is available.
  A live smoke test without `--yes` refused; an approved run reached the adapter
  and exited with `failed after 1 attempt(s)` in this environment. That failure
  is reported, not masked.

## Limits

- The Codex adapter is an `experimental` CLI process adapter, not a stable
  provider contract.
- A live external-agent run requires a local `codex` executable and login; it was
  not executed in this environment.
- The runner does not implement Git worktrees or multi-agent parallel isolation.
  Those remain separate, unclaimed capabilities.
