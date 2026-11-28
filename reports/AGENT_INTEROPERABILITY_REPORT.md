# Agent interoperability report

Date: 2026-11-28

## Current contract

`overlay/packages/ocx/src/ports/agent.ts` defines versioned `AgentAdapter`:

- `start(task, directory, context?, model?)`
- streaming `AgentEvent` (`text`, `tool`, `approval`, `error`, `done`)
- `interrupt()` and `close()`
- capabilities: context, memory, tools, approvals, streaming, verification
- integration class: `native`, `official-api`, `protocol`, `cli`, `experimental`

`workflow/runner.ts` consumes only this contract: ownership preflight, bounded
retries, no-progress stop, cancellation and checkpoint status. It does not
assume a vendor's session model.

## Evaluated integrations

| Integration | Class | State | Evidence |
| --- | --- | --- | --- |
| Upstream OpenCode agent loop | host/native | Exercised by the OCX CLI/TUI | full acceptance, session tests |
| Codex CLI process adapter | experimental CLI | Runnable only with local `codex` + login | mock runner tests; approved live attempt failed honestly after 1 attempt in this environment |
| Deterministic mock adapter | test-only | Contract/runner tests | `workflow/runner.test.ts` |

There are **not** two stable independent production-grade adapters. The mission
requires demonstrating independence; that has not been demonstrated. The Codex
adapter is explicitly experimental, is not CI-verified, and must not be marketed
as agent independence.

## Contract gaps

- Session identity is adapter-local; no shared resume token across adapters.
- Approval bridging is declared but no adapter supplies a production approval UI.
- Verification requests/results are not normalized across adapters.
- Context/memory capability negotiation is declared but not exercised by two
  independent implementations.
- Tool-event schemas are generic (`name`, `status`) and not sufficient to compare
  results across vendors.

## Next action

Add a second stable adapter with a documented official API/protocol, a common
approval/verification exchange and cross-adapter fixtures. Until then, support is
one native loop plus one experimental CLI adapter.
