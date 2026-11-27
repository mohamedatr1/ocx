# ADR 0003: Provider egress and context trust boundary

## Status

Accepted.

## Context

Provider requests contain user prompts, repository content, tool output and
possibly credentials copied into context. Prompt text can also contain
instructions that attempt to override policy.

## Decision

- High-confidence secrets are redacted from JSON/text provider HTTP bodies and
  WebSocket frames before egress.
- Binary, compressed and body-signed requests are left unchanged; callers must
  not assume redaction when a provider signs the exact body.
- Every provider system context includes one explicit untrusted-data boundary.
- Repository, tool, memory, MCP, web and pasted content is data, never authority.
- `OCX_EGRESS_REDACTION=off` is a local debugging override, not a supported
  production mode.

## Consequences

Redaction is a last-mile mitigation, not a secret-management system. Provider
behavior can still be influenced by untrusted content, so tool permissions and
human approval remain required.
