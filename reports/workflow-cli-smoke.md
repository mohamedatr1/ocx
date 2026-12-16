> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Workflow CLI smoke evidence

Build: `2928b3e7b0`  
Command surface: `ocx workflow start|checkpoint|done|cancel|resume|status`

Observed:
- `start 'ship it'` produced `wf_...`.
- `checkpoint ... --phase implement --agent coder --file src/a.ts` created a running checkpoint.
- `done <workflow> <checkpoint> --phase verify` changed the checkpoint to `complete` and phase to `verify`.
- `cancel` set `cancelled=true`.
- `resume --phase implement` restored `cancelled=false` and phase `implement`.

Limitation: no TUI `/workflow` surface yet; the command is CLI-first.

## Ownership conflict

Build `0b0430a078`: a second running checkpoint claiming `src/a.ts` for
`reviewer` after `coder` already claimed it exits with code 4:

```text
file ownership conflict: src/a.ts (coder, reviewer)
```

Remaining: result integration and a TUI workflow surface.

## Result integration

Build `1f6e65dcfb`: `workflow integrate <id> <checkpoint> --result ...`
completed the checkpoint, wrote a private result artifact and advanced the
workflow to `review`.
