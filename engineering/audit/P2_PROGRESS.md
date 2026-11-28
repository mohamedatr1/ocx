# P2 Progress

Date: 2026-11-28  
P2 code commit: `6340e963a6`  
Release artifacts rebuilt from that commit.

This is a partial P2 delivery. It does not claim agent-runtime or public-trust
completion.

## Completed

### P2-1 — Versioned agent adapter contract

Added `overlay/packages/ocx/src/ports/agent.ts`:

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

### Release

Six targets rebuilt and signed from `6340e963a6`; host hash:
`8249b2ab8e5fc08475d0fc29e07b99d44cdc75b9149f87f8c103c4c0e6ce65c8`.

## Still open

| ID | Item | Why |
| --- | --- | --- |
| P2-1 | Second host integration spike | Requires a vendor API/CLI and an explicit official/experimental classification |
| P2-4 | Android local voice parity | Android currently uses the system recognizer; local whisper integration would require Android native packaging and a physical-device test |
| P2-5 | Public release trust | Requires an external key owner, revocation channel, hosted CI and independent review |
| P2-6 | Independent runtime prototype | Not safe before the adapter/context/verification contracts are proven |

P2 is not fully complete. No P2 public-trust or independent-runtime claim is made.
