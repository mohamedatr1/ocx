import type { Database } from "bun:sqlite"
import { extractMemoryProposals, type LearningOutcome } from "./learning.js"
import { listProposals, proposeMemory, type ProposalRecord } from "./store.js"

/**
 * Converts an explicit, verified workflow outcome into review-only memory
 * proposals. Nothing is applied automatically; the owner must evaluate and
 * approve it through the normal proposal path.
 */
export function observeOutcome(db: Database, projectId: string, outcome: LearningOutcome): ProposalRecord[] {
  const existing = new Set(listProposals(db, projectId).map((proposal) => `${proposal.title}\0${proposal.content}`))
  const created: ProposalRecord[] = []
  for (const input of extractMemoryProposals(outcome)) {
    const key = `${input.title}\0${input.content}`
    if (existing.has(key)) continue
    created.push(proposeMemory(db, projectId, { ...input, source: input.source ?? "workflow:auto" }))
    existing.add(key)
  }
  return created
}
