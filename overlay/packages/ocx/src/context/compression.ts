export type SessionFact = {
  readonly role: "user" | "assistant" | "tool"
  readonly text: string
  readonly kind?: "objective" | "decision" | "completed" | "unresolved" | "test" | "constraint" | "note"
  readonly verified?: boolean
  readonly files?: readonly string[]
}

export type SessionSummary = {
  readonly objectives: readonly string[]
  readonly decisions: readonly string[]
  readonly completed: readonly string[]
  readonly unresolved: readonly string[]
  readonly tests: readonly string[]
  readonly constraints: readonly string[]
  readonly files: readonly string[]
  readonly unverified: readonly string[]
  readonly limitations: readonly string[]
}

/**
 * Deterministic structured summary. It never promotes an unverified statement
 * to a fact; the caller should retain links to the original evidence.
 */
export function compressSession(facts: readonly SessionFact[]): SessionSummary {
  const bucket = (predicate: (fact: SessionFact) => boolean) => facts.filter(predicate).map((fact) => fact.text)
  const files = [...new Set(facts.flatMap((fact) => fact.files ?? []))].sort()
  return {
    objectives: bucket((fact) => fact.kind === "objective"),
    decisions: bucket((fact) => fact.kind === "decision"),
    completed: bucket((fact) => fact.kind === "completed" && fact.verified === true),
    unresolved: bucket((fact) => fact.kind === "unresolved"),
    tests: bucket((fact) => fact.kind === "test"),
    constraints: bucket((fact) => fact.kind === "constraint"),
    files,
    unverified: bucket((fact) => fact.verified !== true && (fact.kind === "completed" || fact.kind === "decision" || fact.kind === "test")),
    limitations: [
      "Summary is derived from classified facts; it is not a model-generated transcript replacement.",
      "Only verified completed facts enter `completed`; unverified claims remain in `unverified`.",
      "Original messages/files should remain retrievable for evidence.",
    ],
  }
}
