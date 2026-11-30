/**
 * Versioned agent adapter contract. This is intentionally an interface only:
 * a host adapter must implement it and document its official/experimental
 * status. OCX must not infer compatibility from a vendor name alone.
 */
export const AGENT_ADAPTER_VERSION = 1 as const

export type AgentCapabilities = {
  readonly context: boolean
  readonly memory: boolean
  readonly tools: boolean
  readonly approvals: boolean
  readonly streaming: boolean
  readonly verification: boolean
}

export type AgentStartInput = {
  readonly task: string
  readonly directory: string
  readonly context?: string
  readonly model?: { readonly providerID: string; readonly id: string }
  /** Stable across retries of the same checkpoint; adapters use it to dedupe effects. */
  readonly idempotencyKey?: string
}

export type AgentEvent =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "tool"; readonly name: string; readonly status: string; readonly callId?: string }
  | { readonly type: "approval"; readonly id: string; readonly action: string }
  | { readonly type: "error"; readonly message: string; readonly retryable?: boolean }
  | { readonly type: "done"; readonly outcome: "succeeded" | "failed" | "interrupted" }

export type AgentSession = {
  readonly id: string
  readonly events: () => AsyncIterable<AgentEvent>
  interrupt: () => Promise<boolean>
  close: () => Promise<void>
}

export interface AgentAdapter {
  readonly version: typeof AGENT_ADAPTER_VERSION
  readonly id: string
  readonly integration: "native" | "official-api" | "protocol" | "cli" | "experimental"
  capabilities: () => AgentCapabilities
  start: (input: AgentStartInput) => Promise<AgentSession>
}

export function assertAgentAdapter(adapter: AgentAdapter) {
  if (adapter.version !== AGENT_ADAPTER_VERSION) throw new Error(`unsupported agent adapter version: ${adapter.version}`)
  if (!/^[a-z0-9][a-z0-9._-]{1,80}$/i.test(adapter.id)) throw new Error("agent adapter id is invalid")
  if (!["native", "official-api", "protocol", "cli", "experimental"].includes(adapter.integration)) throw new Error("agent adapter integration is invalid")
  return adapter
}
