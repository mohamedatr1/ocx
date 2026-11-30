> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P2 Progress

Date: 2026-11-28  
P2 code commit: `fccad9f4e9`  
Release artifacts rebuilt from that commit.

This is a partial P2 delivery. It does not claim agent-runtime or public-trust
completion.

## Completed

### P2-1 — Versioned agent adapter contract and process spike

Added `overlay/packages/ocx/src/ports/agent.ts` and
`ports/process-agent.ts` (argv-only JSONL process adapter, explicit
interrupt/close; Codex CLI factory, not wired into the runner):

- `AGENT_ADAPTER_VERSION = 1`
- capability declaration (context, memory, tools, approvals, streaming,
  verification)
- start/event/interrupt/close session interface
- integration classification: native, official API, protocol, CLI, experimental
- contract validation test

No second vendor adapter is wired yet; the interface prevents an unverified
“universal compatibility” claim.

### P2-2 — Review-only workflow memory observation

Added `overlay/packages/ocx/src/memory/observe.ts` and wired completed workflows
to create review-only proposals when memory is enabled.

- Uses the existing proposal/evaluate/approve path.
- Deduplicates identical proposals.
- Never auto-applies a memory or changes policy.
- Test: observe module and proposal workflow.

### P2-3 — Project DNA

Added `overlay/packages/ocx/src/index/dna.ts`.

`ocx index status --json` now includes deterministic project DNA:

- language counts
- top-level directories
- entry-point candidates
- exported symbols
- test-file candidates
- config files
- explicit heuristic limitations

Test: `dna.test.ts`.

### P2-1 process adapter

`ProcessAgentAdapter` is covered by a mock-process test. The Codex CLI factory
is an experimental spike and was not run against a live model host; it is not
wired into the product runner.

### Release

Six targets rebuilt and signed from `6340e963a6`; host hash:
`27bcaee624ae596d9c33e24703f5c389994787ea0d7933d171ff5f6440b7e1b0`.

## Still open

| ID | Item | Why |
| --- | --- | --- |
| P2-1 | Second host integration spike | `codex login status` = **Not logged in**; no local Ollama/provider; adapter is mock-tested only |
| P2-4 | Android local voice parity | `adb devices` is empty; Android currently uses the system recognizer; local whisper requires native packaging and a physical-device test |
| P2-5 | Public release trust | Requires an external key owner, revocation channel and independent review; hosted CI is green and the current key is project-local |
| P2-6 | Independent runtime prototype | Not safe before the adapter/context/verification contracts are proven |

P2 is not fully complete. No P2 public-trust or independent-runtime claim is made.
