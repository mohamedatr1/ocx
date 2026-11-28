import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import {
  cleanMemories,
  deleteMemory,
  editMemory,
  exportMemories,
  importMemories,
  listMemories,
  memoryProject,
  memoryStats,
  openMemory,
  proposeMemory,
  evaluateProposal,
  compareProposal,
  approveProposal,
  listProposals,
  rejectProposal,
  remember,
  searchMemories,
  staleMemories,
  memoryConflicts,
  revalidateMemory,
  revalidationHistory,
  show,
} from "./store.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-memory-"))
const paths = resolvePaths({ OCX_DATA_DIR: path.join(root, "data"), OCX_CONFIG_DIR: path.join(root, "config"), OCX_TMP_DIR: path.join(root, "tmp") }, root)
const opened = openMemory(paths)
const project = await memoryProject(opened.db, root)

afterAll(() => {
  opened.db.close()
  fs.rmSync(root, { recursive: true, force: true })
})

describe("project memory", () => {
  test("stores and retrieves a memory with provenance", () => {
    const record = remember(opened.db, project.id, {
      category: "architecture",
      title: "Use SQLite",
      content: "The project stores derived data in SQLite.",
      files: ["src/db.ts"],
      verification: "verified",
      confidence: 0.9,
    })
    expect(record.id.startsWith("mem_")).toBe(true)
    expect(show(opened.db, project.id, record.id).title).toBe("Use SQLite")
    expect(listMemories(opened.db, project.id)).toHaveLength(1)
  })

  test("searches within the project and filters by category", () => {
    remember(opened.db, project.id, { category: "testing", title: "Run bun test", content: "Tests run from the package directory." })
    const hits = searchMemories(opened.db, project.id, "SQLite")
    expect(hits.some((hit) => hit.title === "Use SQLite")).toBe(true)
    expect(listMemories(opened.db, project.id, { category: "testing" })).toHaveLength(1)
  })

  test("rejects secret-like content", () => {
    expect(() =>
      remember(opened.db, project.id, {
        category: "other",
        title: "leak",
        content: "token = 'ghp_" + "c".repeat(36) + "'",
      }),
    ).toThrow(/secret/)
  })

  test("edits and deletes scoped records", () => {
    const record = listMemories(opened.db, project.id).find((item) => item.title === "Run bun test")
    if (!record) throw new Error("expected the testing record")
    const edited = editMemory(opened.db, project.id, record.id, { title: "Renamed", verification: "disputed" })
    expect(edited.title).toBe("Renamed")
    expect(edited.verification).toBe("disputed")
    deleteMemory(opened.db, project.id, record.id)
    expect(listMemories(opened.db, project.id).some((item) => item.id === record.id)).toBe(false)
  })

  test("does not read another project's record", () => {
    const other = "proj_other"
    opened.db.run("INSERT INTO projects (id, root, created_at, updated_at) VALUES (?, ?, ?, ?)", [other, path.join(root, "other"), Date.now(), Date.now()])
    const record = remember(opened.db, project.id, { category: "fact", title: "private", content: "only for this project" })
    expect(() => show(opened.db, other, record.id)).toThrow(/not found/)
    expect(searchMemories(opened.db, other, "private")).toHaveLength(0)
  })

  test("runs propose/evaluate/approve and rejects duplicates", () => {
    const proposed = proposeMemory(opened.db, project.id, {
      category: "convention",
      title: "Use explicit errors",
      content: "Return typed errors instead of throwing strings.",
      files: ["src/errors.ts"],
      confidence: 0.9,
      evidence: "Reviewed in the architecture decision.",
    })
    expect(evaluateProposal(opened.db, project.id, proposed.id).decision).toBe("approve")
    const approved = approveProposal(opened.db, project.id, proposed.id)
    expect(approved.memory.title).toBe("Use explicit errors")
    expect(approved.proposal.status).toBe("approved")
    const duplicate = proposeMemory(opened.db, project.id, {
      category: "convention",
      title: "Use explicit errors",
      content: "Return typed errors instead of throwing strings.",
      confidence: 0.9,
      evidence: "duplicate",
    })
    expect(evaluateProposal(opened.db, project.id, duplicate.id).decision).toBe("reject")

    remember(opened.db, project.id, { category: "architecture", title: "Use SQLite", content: "Use Postgres instead.", files: ["src/db.ts"] })
    const conflict = proposeMemory(opened.db, project.id, {
      category: "architecture",
      title: "Use SQLite",
      content: "Use a different database.",
      evidence: "test",
      confidence: 0.9,
    })
    const evaluation = evaluateProposal(opened.db, project.id, conflict.id)
    expect(evaluation.decision).toBe("review")
    expect(evaluation.conflictOf).toBeDefined()
    expect(staleMemories(opened.db, project.id, ["src/db.ts"]).length).toBeGreaterThan(0)
    expect(memoryConflicts(opened.db, project.id).length).toBeGreaterThan(0)

    const stale = staleMemories(opened.db, project.id, ["src/db.ts"])[0]
    if (!stale) throw new Error("expected stale memory")
    const revalidated = revalidateMemory(opened.db, project.id, stale.id, {
      verification: "unverified",
      reason: "referenced file changed",
      evidence: "src/db.ts differs from the recorded commit",
    })
    expect(revalidated.memory.verification).toBe("unverified")
    expect(revalidationHistory(opened.db, project.id, stale.id)[0]?.reason).toBe("referenced file changed")
  })

  test("compares proposals without mutating them", () => {
    const proposed = proposeMemory(opened.db, project.id, {
      category: "fact",
      title: "Comparison target",
      content: "A database migration must remain reversible.",
      confidence: 0.9,
      evidence: "reviewed migration policy",
    })
    expect(compareProposal(opened.db, project.id, proposed.id).recommendation).toBe("apply")
    const existing = remember(opened.db, project.id, {
      category: "fact",
      title: "Comparison target",
      content: "A database migration must remain reversible.",
      verification: "verified",
      confidence: 1,
    })
    const comparison = compareProposal(opened.db, project.id, proposed.id)
    expect(comparison.recommendation).toBe("reject")
    expect(comparison.memories.some((candidate) => candidate.id === existing.id && candidate.similarity === 1)).toBe(true)
    expect(listProposals(opened.db, project.id).find((item) => item.id === proposed.id)?.status).toBe("proposed")
  })

  test("requires review for expired proposals but keeps them unapplied", () => {
    const proposed = proposeMemory(opened.db, project.id, {
      category: "fact",
      title: "Expired proposal",
      content: "This should not be applied automatically.",
      confidence: 0.9,
      evidence: "temporary",
      expiresAt: Date.now() - 1000,
    })
    const evaluation = evaluateProposal(opened.db, project.id, proposed.id)
    expect(evaluation.decision).toBe("review")
    expect(evaluation.reasons.join(" ")).toContain("expired")
    expect(listMemories(opened.db, project.id).some((item) => item.title === "Expired proposal")).toBe(false)
  })

  test("requires review for low-confidence proposals and supports rejection", () => {
    const proposed = proposeMemory(opened.db, project.id, { category: "fact", title: "Low confidence", content: "Maybe true." })
    expect(evaluateProposal(opened.db, project.id, proposed.id).decision).toBe("review")
    expect(rejectProposal(opened.db, project.id, proposed.id, "not enough evidence").status).toBe("rejected")
    expect(listProposals(opened.db, project.id, "proposed").some((item) => item.id === proposed.id)).toBe(false)
  })

  test("rejects secrets in proposals", () => {
    expect(() =>
      proposeMemory(opened.db, project.id, {
        category: "fact",
        title: "leak",
        content: "token = 'ghp_" + "d".repeat(36) + "'",
      }),
    ).toThrow(/secret/)
  })

  test("exports and imports without overwriting duplicates", () => {
    const payload = exportMemories(opened.db, project.id)
    expect(payload.version).toBe(2)
    expect(payload.proposals.length).toBeGreaterThan(0)
    const result = importMemories(opened.db, project.id, payload)
    expect(result.skipped).toBeGreaterThan(0)
    const countBefore = listMemories(opened.db, project.id).length
    const fresh = { ...payload, memories: [{ category: "fact", title: "fresh", content: "imported record", verification: "unverified" }] }
    expect(importMemories(opened.db, project.id, fresh).imported).toBe(1)
    expect(listMemories(opened.db, project.id).length).toBe(countBefore + 1)
  })

  test("cleans expired records and reports stats", () => {
    remember(opened.db, project.id, {
      category: "fact",
      title: "expired",
      content: "old",
      expiresAt: Date.now() - 1000,
    })
    expect(memoryStats(opened.db, project.id).expired).toBeGreaterThanOrEqual(1)
    expect(cleanMemories(opened.db, project.id, { expired: true })).toBeGreaterThanOrEqual(1)
  })
})
