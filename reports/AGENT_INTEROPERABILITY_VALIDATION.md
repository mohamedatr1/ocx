> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Agent interoperability validation

Date: 2026-11-28

## Implemented adapter

`overlay/packages/ocx/src/ports/http-agent.ts` implements a generic JSON/SSE
protocol:

- `POST /sessions`
- `GET /sessions/:id/events`
- `POST /sessions/:id/interrupt`
- `POST /sessions/:id/close`

It validates session IDs, rejects non-2xx starts, maps text/tool/approval/error/
done events, and closes/interrupts explicitly.

## Tests

`http-agent.test.ts`: success stream, interrupt propagation, close lifecycle,
non-2xx rejection (2 tests). `workflow/runner.test.ts` covers bounded retries,
failure and cancellation against a mock adapter.

## Integration status

- Native OpenCode loop: exercised by OCX.
- Codex CLI: experimental; requires local executable/login; live attempt failed
  honestly in this environment.
- HTTP/SSE: conformance-tested against a local server; **no external production
  vendor is verified**.

No agent-agnostic production claim is made. `mock` and local conformance are not
evidence of a production integration.
