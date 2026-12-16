# OCX Execution Lifecycle Hardening — Phase 2 Historical Baseline

> **Historical Baseline (2026-11-30, Phase 2).** Partial-status findings and the 23-patch count below are historical phase snapshots; they are not OCX 1.0.0 status. Current evidence: [RELEASE_READINESS.md](../../RELEASE_READINESS.md), [OCX_SECURITY_ACCEPTANCE.md](OCX_SECURITY_ACCEPTANCE.md), [docs/upstream/local-patches.md](../upstream/local-patches.md).

Date: 2026-11-30  
Status: **PARTIAL**; local execution path implemented and tested, agent-internal
tool effects and full crash injection remain open.

## Implemented

### Retry and error policy
`overlay/packages/ocx/src/workflow/retry.ts`

- `classifyFailure`: transient (timeout, 408/425/429/5xx, ECONNRESET,
  ECONNREFUSED, ETIMEDOUT, EAI_AGAIN, EPIPE, ENETUNREACH), permanent, cancelled.
- `backoffDelay`: bounded exponential delay with deterministic-testable jitter.
- `retryOperation`: aborts on signal, retries only transient failures, never
  retries permanent failures.
- Runner uses the classifier for adapter start/error events, introduces jitter,
  stops immediately on permanent failures, and keeps retry bounds.

### Duplicate suppression and idempotency
- `AgentEvent.tool` now carries optional `callId`; the runner suppresses repeated
  `(callId, name, status)` events.
- `AgentStartInput.idempotencyKey` is stable per workflow checkpoint and passed
  across retries.
- `workflow/effects.ts` provides stable canonical keys and a durable
  `EffectJournal` with `claimed/completed/failed`, atomic persistence and
  explicit release. Duplicate claims are rejected; a crash leaves a visible claim.
- `workflow task ... verify` uses the journal before executing verification
  commands; completed effects are not replayed for the same workflow/task/tree/command.

### Process lifecycle
- `util/process.run`: detached POSIX process groups; Windows `taskkill /T /F`;
  timeout escalates SIGTERM→SIGKILL across the tree; output remains capped.
- `ProcessAgentAdapter`: bounded stdout/stderr, 1 MiB line cap, attempt timeout,
  process-tree interrupt/close, explicit retryable timeout errors.
- Runner interrupts an in-flight session on abort and on attempt timeout, then
  closes it; cancellation is not retried.

### Recovery, ownership and approval
- `recoverInterruptedWorkflow`: running checkpoints from a dead host become
  `failed` with preserved progress before a new run starts.
- `addCheckpoint` enforces write ownership against every currently running
  checkpoint; the runner also performs the preflight check.
- Tool-capable agents require `approveDestructive`; CLI exposes
  `ocx workflow run ... --approve-destructive` in addition to `--yes`.
- `security/approval.ts` classifies destructive commands for host-side callers.

## Verification

- **270 OCX tests pass / 0 fail**, 1,792 assertions.
- Runner tests: permanent error no retry, in-flight cancel/interrupt, attempt
  timeout, duplicate tool suppression, stable idempotency key, host recovery.
- Retry tests: classification, bounded jitter, transient retry, cancellation.
- Effect journal: durable reopening and duplicate suppression.
- State: ownership enforcement and interrupted-workflow recovery.
- Manual process-tree smoke: timed out parent plus spawned grandchild; parent
  reported timeout and grandchild was dead after kill.
- `bun run check`: 23 patches owned, identity passes.

## Not claimed

- No OS sandbox (Phase 3).
- Agent-internal tool calls are not intercepted by the host; approval is coarse
  and the journal covers host-side verification effects, not every external tool.
- No exhaustive kill-at-every-fsync/disk-full harness (Phase 9).
- No multi-writer workflow daemon; recovery assumes one host at a time.
- Idempotent verification may skip a repeated command when the workflow ID,
  task, tree and command are all unchanged; this is intentional for replay
  safety but is not a general cache.
