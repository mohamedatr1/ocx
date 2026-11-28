import fs from "node:fs"
import path from "node:path"
import { loadConfig, updateConfig } from "@opencode/ocx/config"
import {
  cleanMemories,
  deleteMemory,
  editMemory,
  exportMemories,
  importMemories,
  listMemories,
  MEMORY_CATEGORIES,
  memoryProject,
  memoryStats,
  openMemory,
  proposeMemory,
  listProposals,
  evaluateProposal,
  compareProposal,
  approveProposal,
  rejectProposal,
  remember,
  searchMemories,
  show,
  type MemoryCategory,
} from "@opencode/ocx/memory/store"
import { resolvePaths } from "@opencode/ocx/paths"
import { appendAudit } from "@opencode/ocx/security/audit-log"
import { OcxError } from "@opencode/ocx/util/errors"
import { confirm, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"

async function context(requireEnabled = false) {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  if (requireEnabled && !config.memory.enabled) {
    throw new OcxError("memory-disabled", 'project memory is disabled. Run "ocx memory enable" to opt in.', 2)
  }
  const opened = openMemory(paths)
  const project = await memoryProject(opened.db, process.cwd())
  return { paths, opened, project }
}

export const enable = ocxHandler(Ocx.memory.commands.enable, async (input) => {
  const paths = resolvePaths()
  await updateConfig(paths, (config) => ({ ...config, memory: { enabled: true } }))
  appendAudit(paths, { event: "memory.enable" })
  if (input.json) return printJson({ enabled: true })
  line("Project memory is enabled. Records are still created only by explicit commands.")
})

export const disable = ocxHandler(Ocx.memory.commands.disable, async (input) => {
  const paths = resolvePaths()
  await updateConfig(paths, (config) => ({ ...config, memory: { enabled: false } }))
  appendAudit(paths, { event: "memory.disable" })
  if (input.json) return printJson({ enabled: false })
  line("Project memory is disabled. Existing records are not deleted.")
})

export const rememberHandler = ocxHandler(Ocx.memory.commands.remember, async (input) => {
  const ctx = await context(true)
  try {
    const content = input.content.join(" ").trim()
    const title = optional(input.title)?.trim() || content.slice(0, 72)
    const record = remember(ctx.opened.db, ctx.project.id, {
      category: input.category as MemoryCategory,
      title,
      content,
      files: [...input.file],
      commit: optional(input.commit),
      verification: input.verification,
    })
    appendAudit(ctx.paths, { event: "memory.remember", id: record.id, category: record.category })
    if (input.json) return printJson(record)
    heading("Memory stored")
    field("ID", record.id)
    field("Category", record.category)
    field("Title", record.title)
  } finally {
    ctx.opened.db.close()
  }
})

export const propose = ocxHandler(Ocx.memory.commands.propose, async (input) => {
  const ctx = await context(true)
  try {
    const content = input.content.join(" ").trim()
    const confidence = optional(input.confidence) === undefined ? 0.5 : Number(optional(input.confidence))
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new OcxError("memory-confidence", "confidence must be between 0 and 1", 2)
    const proposal = proposeMemory(ctx.opened.db, ctx.project.id, {
      category: input.category as MemoryCategory,
      title: optional(input.title)?.trim() || content.slice(0, 72),
      content,
      files: [...input.file],
      confidence,
      evidence: optional(input.evidence),
      expiresAt: optional(input.expiresAt),
    })
    appendAudit(ctx.paths, { event: "memory.proposed", id: proposal.id, category: proposal.category })
    if (input.json) return printJson(proposal)
    line(`Proposal ${proposal.id} recorded. Review it with "ocx memory evaluate ${proposal.id}".`)
  } finally {
    ctx.opened.db.close()
  }
})

export const proposals = ocxHandler(Ocx.memory.commands.proposals, async (input) => {
  const ctx = await context()
  try {
    const statusValue = optional(input.status)
    const status = statusValue === undefined ? undefined : (["proposed", "approved", "rejected"].includes(statusValue) ? statusValue as "proposed" | "approved" | "rejected" : undefined)
    if (statusValue && !status) throw new OcxError("memory-status", "status must be proposed, approved or rejected", 2)
    const rows = listProposals(ctx.opened.db, ctx.project.id, status)
    if (input.json) return printJson({ proposals: rows })
    heading("Memory proposals")
    if (rows.length === 0) return line("No proposals.")
    for (const row of rows) line(`${row.id}  ${row.status.padEnd(9)} ${row.confidence.toFixed(2)}  ${row.title}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const evaluate = ocxHandler(Ocx.memory.commands.evaluate, async (input) => {
  const ctx = await context()
  try {
    const result = evaluateProposal(ctx.opened.db, ctx.project.id, input.id)
    if (input.json) return printJson(result)
    heading(`Proposal ${result.proposal.id}`)
    field("Decision", result.decision)
    for (const reason of result.reasons) line(`  ${reason}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const compare = ocxHandler(Ocx.memory.commands.compare, async (input) => {
  const ctx = await context()
  try {
    const result = compareProposal(ctx.opened.db, ctx.project.id, input.id)
    if (input.json) return printJson(result)
    heading(`Proposal ${result.proposal.id}`)
    field("Recommendation", result.recommendation)
    for (const reason of result.reasons) line(`  ${reason}`)
    for (const candidate of result.memories) line(`  memory ${candidate.id}  ${candidate.similarity.toFixed(2)}  ${candidate.title}`)
    for (const candidate of result.proposals) line(`  proposal ${candidate.id}  ${candidate.similarity.toFixed(2)}  ${candidate.title}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const approve = ocxHandler(Ocx.memory.commands.approve, async (input) => {
  const ctx = await context(true)
  try {
    if (!input.yes && !(await confirm(`Approve and apply ${input.id}?`, false))) return
    const result = approveProposal(ctx.opened.db, ctx.project.id, input.id, optional(input.note))
    appendAudit(ctx.paths, { event: "memory.approved", proposal: input.id, memory: result.memory.id })
    if (input.json) return printJson(result)
    line(`Approved ${input.id} as memory ${result.memory.id}.`)
  } finally {
    ctx.opened.db.close()
  }
})

export const reject = ocxHandler(Ocx.memory.commands.reject, async (input) => {
  const ctx = await context()
  try {
    if (!input.yes && !(await confirm(`Reject ${input.id}?`, false))) return
    const proposal = rejectProposal(ctx.opened.db, ctx.project.id, input.id, optional(input.note))
    appendAudit(ctx.paths, { event: "memory.rejected", proposal: input.id })
    if (input.json) return printJson(proposal)
    line(`Rejected ${input.id}.`)
  } finally {
    ctx.opened.db.close()
  }
})

export const list = ocxHandler(Ocx.memory.commands.list, async (input) => {
  const ctx = await context()
  try {
    const category = optional(input.category) ? validateCategory(optional(input.category) as string) : undefined
    const records = listMemories(ctx.opened.db, ctx.project.id, { category, limit: input.limit })
    if (input.json) return printJson({ project: ctx.project.root, records })
    heading(`Memory (${ctx.project.root})`)
    if (records.length === 0) return line('No memories yet. Use "ocx memory remember".')
    for (const record of records) line(`${record.id}  [${record.category}] ${record.title}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const search = ocxHandler(Ocx.memory.commands.search, async (input) => {
  const ctx = await context()
  try {
    const category = optional(input.category) ? validateCategory(optional(input.category) as string) : undefined
    const records = searchMemories(ctx.opened.db, ctx.project.id, input.query.join(" "), { category, limit: input.limit })
    if (input.json) return printJson({ project: ctx.project.root, query: input.query.join(" "), records })
    heading(`Memory search: ${input.query.join(" ")}`)
    if (records.length === 0) return line("No memories matched.")
    for (const record of records) {
      line(`${record.id}  [${record.category}] ${record.title}`)
      line(`  ${record.content.replace(/\s+/g, " ").slice(0, 200)}`)
    }
  } finally {
    ctx.opened.db.close()
  }
})

export const showHandler = ocxHandler(Ocx.memory.commands.show, async (input) => {
  const ctx = await context()
  try {
    const record = show(ctx.opened.db, ctx.project.id, input.id)
    if (input.json) return printJson(record)
    heading(record.title)
    field("ID", record.id)
    field("Category", record.category)
    field("Created", new Date(record.createdAt).toISOString())
    field("Updated", new Date(record.updatedAt).toISOString())
    field("Verification", record.verification)
    field("Confidence", String(record.confidence))
    field("Commit", record.commit ?? "n/a")
    if (record.files.length > 0) field("Files", record.files.join(", "))
    line("")
    line(record.content)
  } finally {
    ctx.opened.db.close()
  }
})

export const edit = ocxHandler(Ocx.memory.commands.edit, async (input) => {
  const ctx = await context()
  try {
    const record = editMemory(ctx.opened.db, ctx.project.id, input.id, {
      title: optional(input.title),
      content: optional(input.content),
      category: optional(input.category) ? validateCategory(optional(input.category) as string) : undefined,
      verification: optional(input.verification),
    })
    appendAudit(ctx.paths, { event: "memory.edit", id: record.id })
    if (input.json) return printJson(record)
    line(`Updated ${record.id}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const deleteHandler = ocxHandler(Ocx.memory.commands.delete, async (input) => {
  const ctx = await context()
  try {
    if (!input.yes && !(await confirm(`Delete memory ${input.id}?`, false))) return
    const record = deleteMemory(ctx.opened.db, ctx.project.id, input.id)
    appendAudit(ctx.paths, { event: "memory.delete", id: record.id })
    if (input.json) return printJson({ deleted: record.id })
    line(`Deleted ${record.id}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const exportHandler = ocxHandler(Ocx.memory.commands.export, async (input) => {
  const ctx = await context()
  try {
    const payload = exportMemories(ctx.opened.db, ctx.project.id)
    const text = JSON.stringify(payload, null, 2) + "\n"
    const file = optional(input.file)
    if (file) {
      const target = path.resolve(file)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, text)
      if (input.json) return printJson({ file: target, memories: payload.memories.length })
      return line(`Wrote ${payload.memories.length} memories to ${target}`)
    }
    if (input.json) return printJson(payload)
    process.stdout.write(text)
  } finally {
    ctx.opened.db.close()
  }
})

export const importHandler = ocxHandler(Ocx.memory.commands.import, async (input) => {
  const ctx = await context(true)
  try {
    const target = path.resolve(input.file)
    if (!fs.existsSync(target)) throw new OcxError("memory-import", `file not found: ${target}`, 2)
    let payload: unknown
    try {
      payload = JSON.parse(fs.readFileSync(target, "utf8"))
    } catch {
      throw new OcxError("memory-import", "import file is not valid JSON", 2)
    }
    const result = importMemories(ctx.opened.db, ctx.project.id, payload)
    appendAudit(ctx.paths, { event: "memory.import", imported: result.imported, skipped: result.skipped })
    if (input.json) return printJson(result)
    line(`Imported ${result.imported} memory record(s); skipped ${result.skipped}.`)
  } finally {
    ctx.opened.db.close()
  }
})

export const stats = ocxHandler(Ocx.memory.commands.stats, async (input) => {
  const ctx = await context()
  try {
    const report = memoryStats(ctx.opened.db, ctx.project.id)
    if (input.json) return printJson({ project: ctx.project.root, ...report })
    heading(`Memory stats (${ctx.project.root})`)
    field("Records", String(report.total))
    field("Expired", String(report.expired))
    field("Content bytes", String(report.bytes))
    for (const category of report.byCategory) line(`  ${category.category}: ${category.count}`)
  } finally {
    ctx.opened.db.close()
  }
})

export const clean = ocxHandler(Ocx.memory.commands.clean, async (input) => {
  const ctx = await context()
  try {
    if (!input.expired) throw new OcxError("memory-clean", 'choose --expired to delete expired records', 2)
    if (!input.yes && !(await confirm("Delete expired memory records?", false))) return
    const removed = cleanMemories(ctx.opened.db, ctx.project.id, { expired: true })
    appendAudit(ctx.paths, { event: "memory.clean", removed })
    if (input.json) return printJson({ removed })
    line(`Removed ${removed} expired memory record(s).`)
  } finally {
    ctx.opened.db.close()
  }
})

function validateCategory(value: string) {
  if (!MEMORY_CATEGORIES.includes(value as MemoryCategory)) {
    throw new OcxError("memory-category", `unknown category: ${value}`, 2)
  }
  return value as MemoryCategory
}
