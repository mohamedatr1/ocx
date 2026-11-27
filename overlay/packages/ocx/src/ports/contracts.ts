/**
 * Versioned OCX port contracts.
 *
 * These are product-owned interfaces. Adapters (CLI, TUI, core plugin, remote)
 * may depend on them; the OCX service package must not import upstream code.
 * This is the Phase 2 boundary seed, not a claim that every implementation has
 * migrated yet.
 */
export const OCX_PORT_VERSION = 1 as const

export type PortVersion = typeof OCX_PORT_VERSION

export type ContextEvidenceLevel = "L1" | "L2" | "L3"

export type ContextRequest = {
  readonly root: string
  readonly query: string
  readonly provider?: string
  readonly budgetTokens?: number
  readonly evidenceLevel?: ContextEvidenceLevel
}

export type ContextEvidence = {
  readonly kind: "file" | "symbol" | "memory" | "test" | "diff"
  readonly source: string
  readonly text: string
  readonly path?: string
  readonly line?: number
  readonly score?: number
}

export type ContextResult = {
  readonly version: PortVersion
  readonly text: string
  readonly references: readonly string[]
  readonly evidence: readonly ContextEvidence[]
  readonly estimatedTokens: number
  readonly tokenBasis: string
  readonly estimatedCostUsd: number | null
  readonly cacheKey: string
  readonly truncated: boolean
  readonly omitted: number
}

export interface ContextPort {
  resolve(request: ContextRequest): Promise<ContextResult | null>
}

export type IndexJobRequest = {
  readonly root: string
  readonly mode: "build" | "update" | "watch"
  readonly signal?: AbortSignal
}

export type IndexJobStatus = {
  readonly phase: "enumerate" | "stat" | "read" | "hash" | "parse" | "write" | "refs" | "tests" | "optimize" | "done" | "failed"
  readonly files: number
  readonly indexed: number
  readonly skipped: number
  readonly truncated: boolean
  readonly durationMs: number
}

export interface IndexPort {
  run(request: IndexJobRequest): Promise<IndexJobStatus>
}

export type MemoryPort = {
  propose(input: { readonly projectId: string; readonly title: string; readonly content: string; readonly source: string }): Promise<{ readonly id: string }>
  approve(input: { readonly projectId: string; readonly id: string }): Promise<void>
  reject(input: { readonly projectId: string; readonly id: string; readonly reason?: string }): Promise<void>
  export(projectId: string): Promise<unknown>
}

export type RouterRequest = {
  readonly task: string
  readonly allowedProviders?: readonly string[]
  readonly blockedProviders?: readonly string[]
  readonly override?: string
  readonly minSuccessRate?: number
}

export type RouterDecision = {
  readonly primary: string | null
  readonly fallback: string | null
  readonly explanation: readonly string[]
  readonly limitations: readonly string[]
}

export interface RouterPort {
  decide(request: RouterRequest): Promise<RouterDecision>
}

export type SecurityDecision = {
  readonly allowed: boolean
  readonly reason: string
  readonly requiresApproval: boolean
}

export interface SecurityPort {
  redact(text: string): string
  decide(input: { readonly action: string; readonly paths?: readonly string[]; readonly write?: boolean }): Promise<SecurityDecision>
}

export type WorkflowPhase = "plan" | "implement" | "verify" | "review" | "done" | "cancelled"

export interface WorkflowPort {
  start(input: { readonly task: string }): Promise<{ readonly id: string; readonly phase: WorkflowPhase }>
  checkpoint(input: { readonly id: string; readonly phase: WorkflowPhase; readonly progress: string }): Promise<void>
  cancel(input: { readonly id: string }): Promise<void>
}

export function isPortVersion(value: unknown): value is PortVersion {
  return value === OCX_PORT_VERSION
}
