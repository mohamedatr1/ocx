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
