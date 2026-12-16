# Provider Compatibility and Streaming

Status: **PARTIALLY VERIFIED** (local protocol tests) / **NOT VERIFIED** (live providers)  
Source: `8574b95` + current fixes; upstream v2.4.3.

## Implemented

- Structured `ProviderError` kinds: auth, rate-limit, context-overflow, unavailable, timeout, protocol, aborted, unknown.
- HTTP 408/425 now normalize to retryable `timeout`; 429 preserves `retry-after`; 5xx is retryable; auth/context/invalid requests are not.
- SSE frame parser preserves IDs/sequence numbers, joins multiline data, bounds total bytes, reconnects with `last-event-id`.
- Duplicate frame IDs and non-increasing sequence numbers are suppressed.
- Workflow runner suppresses duplicate tool events by `callId:name:status` within a run.
- Partial tool calls are not executed by OCX; the adapter emits completed events from the protocol.
- Request timeouts and abort signals are propagated.

## Tests run

- `src/ports/provider-errors.test.ts`: normalization, malformed JSON, empty body, 408/425/429/503, timeout.
- `src/ports/http-agent.test.ts`: local protocol/SSE behavior (existing suite).
- `src/ports/process-agent.test.ts`: process adapter contract (existing suite).
- `src/workflow/retry.test.ts`: timeout transient vs abort cancelled.

## Not verified

- Live contract tests for specific vendors (credentials/endpoints unavailable).
- Provider-specific partial tool-call semantics beyond the local protocol.
- Proxy negotiation, streaming cancellation, usage accounting against real providers.
- No claim that a model's advertised capability is correct.

## Acceptance rule

A provider is "supported" only after contract tests (and, where available, authorized live tests) are attached. Otherwise it is "protocol-tested" or "NOT VERIFIED"; marketing names are not evidence.
