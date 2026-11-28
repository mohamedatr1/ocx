# P4 Progress — Durable Workflow and Orchestration

Date: 2026-11-28  
Code: workflow runner core plus `ocx workflow run`  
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
  The command fails honestly if the external adapter cannot start.

## Limits

- The Codex adapter is an `experimental` CLI process adapter, not a stable
  provider contract.
- A live external-agent run requires a local `codex` executable and login; it was
  not executed in this environment.
- The runner does not implement Git worktrees or multi-agent parallel isolation.
  Those remain separate, unclaimed capabilities.
