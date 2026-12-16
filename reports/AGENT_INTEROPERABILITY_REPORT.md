> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Agent interoperability report

Date: 2026-11-28

## Contract

`overlay/packages/ocx/src/ports/agent.ts` defines versioned `AgentAdapter`:
start, streaming events, interrupt, close, capabilities, integration class.
`workflow/runner.ts` consumes only this contract: ownership preflight, bounded
retries, no-progress stop, cancellation and checkpoint status.

## Adapters evaluated

| Integration | Class | State | Evidence |
| --- | --- | --- | --- |
| Upstream OpenCode loop | native | Exercised by OCX CLI/TUI | full acceptance |
| Codex CLI process adapter | experimental CLI | Requires local `codex` + login; not CI-verified | mock runner tests; live attempt failed honestly |
| Generic HTTP/SSE protocol adapter | protocol | Conformance-tested against a local server | `http-agent.test.ts` |
| Deterministic mock | test-only | Contract/runner tests | `workflow/runner.test.ts` |

`HttpAgentAdapter` implements a documented JSON/SSE protocol: `POST /sessions`,
`GET /sessions/:id/events`, `POST /sessions/:id/interrupt`, `POST
/sessions/:id/close`. It validates the returned session id and rejects non-2xx
responses. This is a genuinely different integration path, but **no external
vendor endpoint has been validated**, so it is not a second
production-certified agent integration.

## Conformance tests

- Success stream (`text`, `done`).
- Interrupt propagation.
- Close lifecycle.
- Non-2xx start rejection.
- Adapter contract/version checks remain covered.

## Gaps

- No real vendor protocol endpoint/credential.
- No shared approval/verification exchange across adapters.
- No cross-adapter resume/session identity.
- No independent agent-vs-agent comparison.

No agent-agnostic production claim is made.
