> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Agent Interoperability Audit

## Current state

OCX is currently an **OpenCode-hosted** product. The agent/session/provider
engines remain upstream; OCX adds services and adapters. There is no independent
agent runtime and no stable external agent adapter.

Verified integration points:

- Command/tree and TUI plugin patches (`patches/` (0019 files)).
- Core hooks for egress/context/router (`ocx-egress.ts`, `ocx-context.ts`).
- Remote companion over upstream `/api/*`.
- MCP/plugins inherited from upstream, not made OCX-stable.

## Potential integrations

| Host | Official mechanism | Capabilities | Feasibility / limits |
| --- | --- | --- | --- |
| OpenCode | Pinned process/API + TUI plugin hooks | Full current OCX host | Native today; tightly coupled |
| Claude Code | CLI/agent SDK/ACP where supported by the vendor | Prompts, tools, MCP, sessions | Adapter prototype possible; no stable context/verification injection without vendor API |
| OpenAI Codex | CLI/API/agent integration where exposed | Prompts/tools/sessions | Experimental; avoid claiming stable |
| Cursor | IDE/extension APIs vary by product/version | Context, commands | No universal public agent API; CLI bridge only |
| Aider | CLI/process + git workflow | Prompt/context, repo edits | Process adapter feasible; no standard evidence API |
| Generic agent | ACP/MCP/CLI | Capability-dependent | Adapter contract required; do not promise universal support |

## Required adapter contract (proposed, not implemented)

```ts
interface OcxAgentAdapter {
  capabilities(): { context, memory, tools, approvals, sessions, streaming }
  start(input): SessionHandle
  send(handle, prompt, context): AsyncIterable<Event>
  interrupt(handle): Promise<InterruptResult>
  verify(handle, evidence): Promise<VerificationResult>
  close(handle): Promise<void>
}
```

Context, memory and verification must be offered as versioned OCX APIs; an agent
must not read OCX SQLite directly.

## Independent runtime

**Not feasible as the next milestone.** Upstream owns the session/provider/tool
engines; a standalone runtime would require model transport, tool permissions,
streaming, compaction and recovery. The correct sequence is:

1. Stabilize `ocx-compat-opencode` and the context/verification ports.
2. Prove one CLI/process adapter for a second agent.
3. Add a minimal runtime only if measured use cases cannot be served by adapters.

## Verdict

OpenCode interoperability is **verified but coupled**. External agent support is
**early/experimental**; no universal compatibility claim is justified.
