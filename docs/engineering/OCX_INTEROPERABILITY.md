# OCX Model and Agent Interoperability — Phase 7

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Status: **PARTIAL**; protocol lifecycle hardening and capability requirements
landed, but no real external production vendor was integrated.

## Provider errors

`ports/provider-errors.ts` classifies:

- `auth` (401/403)
- `rate-limit` (429, Retry-After, bounded)
- `context-overflow`
- `unavailable` (5xx, retryable)
- `timeout` / `aborted`
- `protocol` (empty/204 body, malformed JSON, invalid session id)
- `unknown`

Empty bodies and malformed JSON are never treated as success. Error messages do
not include provider bodies beyond bounded classification.

## HTTP/SSE lifecycle

`ports/http-agent.ts` now provides:

- request timeout and normalized transport errors;
- empty/204/malformed start response rejection;
- chunked SSE frame parsing, multi-line `data:`, comments and event IDs;
- deduplication by SSE id and monotonic sequence suppression;
- reconnection with `Last-Event-ID` and bounded attempts/delay;
- incomplete-stream failure instead of a fake success;
- event-stream byte cap;
- interrupt/close cleanup.

Local conformance tests cover duplicate replay, out-of-order sequence numbers,
split frames, reconnect replay suppression and incomplete streams.

## Model compatibility

`models/router.ts` accepts `required` capabilities:

- tools, reasoning, minimum context, input/output modality;
- incompatible models are filtered before ranking;
- no incompatible model becomes a silent fallback;
- when none match, `primary` and `fallback` are both null with an explanation.

## Real vendor status

No supported production vendor endpoint/credential is configured. The Codex CLI
adapter remains experimental and is not claimed as a production integration.
External end-to-end vendor validation is **BLOCKED**, not mocked as success.

## Tests

- Provider error normalization: auth, rate-limit, context overflow, timeout,
  empty and malformed bodies.
- HTTP adapter: success, start failures, duplicate replay, out-of-order events,
  reconnect with Last-Event-ID, incomplete stream.
- Model routing: required capabilities and no silent downgrade.

## Remaining risks

- SSE reconnect is bounded but not a full resumable protocol with server
  acknowledgement.
- No real vendor authentication/quota/rate-limit integration.
- Model compatibility relies on catalog metadata; missing metadata is treated
  as incapable for required fields.
- Backpressure is bounded by reader-driven parsing and an event-byte cap, not a
  configurable producer credit scheme.
