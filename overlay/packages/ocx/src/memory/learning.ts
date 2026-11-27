import type { ProposeInput } from "./store.js"

export type LearningOutcome = {
  readonly outcome: "success" | "failure"
  readonly task: string
  readonly files?: readonly string[]
  readonly commands?: readonly { command: string; exitCode: number }[]
  readonly notes?: readonly string[]
  readonly evidence?: string
  readonly commit?: string
}

/**
 * Produces review-only memory proposals. It never applies records automatically
 * and never treats an unverified failure note as a policy or fact.
 */
export function extractMemoryProposals(input: LearningOutcome): ProposeInput[] {
  const evidence = input.evidence?.trim() || `task: ${input.task}`
  const files = [...(input.files ?? [])]
  const successful = (input.commands ?? []).filter((item) => item.exitCode === 0)
  const failed = (input.commands ?? []).filter((item) => item.exitCode !== 0)
  const proposals: ProposeInput[] = []
  if (input.outcome === "success") {
    proposals.push({
      category: "convention",
      title: `Successful approach: ${input.task.slice(0, 80)}`,
      content: `Verified task completed using ${successful.map((item) => item.command).join(", ") || "the recorded workflow"}.`,
      files,
      commit: input.commit,
      source: "learning:success",
      confidence: successful.length > 0 ? 0.8 : 0.6,
      evidence,
    })
  } else {
    proposals.push({
      category: "bug",
      title: `Failure to investigate: ${input.task.slice(0, 80)}`,
      content: `The task failed${failed.length ? ` at: ${failed.map((item) => item.command).join(", ")}` : ""}. Do not treat this as a verified resolution.`,
      files,
      commit: input.commit,
      source: "learning:failure",
      confidence: 0.4,
      evidence,
    })
  }
  for (const note of input.notes ?? []) {
    if (!note.trim()) continue
    proposals.push({
      category: "discovery",
      title: `Observed: ${input.task.slice(0, 64)}`,
      content: note.trim().slice(0, 2_000),
      files,
      commit: input.commit,
      source: "learning:observation",
      confidence: 0.4,
      evidence,
    })
  }
  return proposals
}
