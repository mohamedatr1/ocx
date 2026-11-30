import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { defaultConfig } from "../overlay/packages/ocx/src/config"
import { buildIndex } from "../overlay/packages/ocx/src/index/builder"
import { searchFiles, searchSymbols } from "../overlay/packages/ocx/src/index/query"
import { openIndex } from "../overlay/packages/ocx/src/index/store"

const count = Math.max(1, Number(process.argv[2] ?? 1000))
const iterations = Math.max(1, Number(process.argv[3] ?? 1))
const root = fs.mkdtempSync(path.join(os.tmpdir(), `ocx-scale-${count}-`))
const paths = { root, indexDb: path.join(root, "index.db"), backups: path.join(root, "backups"), data: root, tmp: path.join(root, "tmp") }

function percentile(values: readonly number[], p: number) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!
}

function resetDatabase() {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(path.join(root, `index.db${suffix}`), { force: true })
}

async function measureQuery(fn: () => unknown, samples = 100) {
  const values: number[] = []
  for (let index = 0; index < samples; index++) {
    const started = performance.now()
    fn()
    values.push(performance.now() - started)
  }
  return { p50: percentile(values, 50), p95: percentile(values, 95) }
}

const BUDGETS: Record<number, { totalP95Ms: number; maxRssBytes: number; queryP95Ms: number; incrementalP95Ms: number }> = {
  1000: { totalP95Ms: 5_000, maxRssBytes: 512 * 1024 * 1024, queryP95Ms: 50, incrementalP95Ms: 2_000 },
  10000: { totalP95Ms: 20_000, maxRssBytes: 768 * 1024 * 1024, queryP95Ms: 50, incrementalP95Ms: 2_000 },
  50000: { totalP95Ms: 90_000, maxRssBytes: 1024 * 1024 * 1024, queryP95Ms: 50, incrementalP95Ms: 3_000 },
}
const budget = BUDGETS[count] ?? BUDGETS[50_000]!
const runs: { totalMs: number; startupMs: number; phasesMs: Record<string, number>; rss: number; fileSearch: { p50: number; p95: number }; symbolSearch: { p50: number; p95: number }; incrementalMs: number }[] = []
try {
  for (let index = 0; index < count; index++) {
    const dir = path.join(root, "src", `group-${Math.floor(index / 100)}`)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, `file-${index}.ts`), `export function fn${index}() { return ${index} }\n`)
  }
  for (let iteration = 0; iteration < iterations; iteration++) {
    resetDatabase()
    const startupStarted = performance.now()
    const opened = openIndex(paths as never)
    const startupMs = performance.now() - startupStarted
    try {
      const config = defaultConfig()
      config.index.maxFiles = Math.max(config.index.maxFiles, count + 10)
      const started = performance.now()
      const stats = await buildIndex({ root, db: opened.db, config, full: true })
      const totalMs = performance.now() - started
      const probe = `fn${Math.max(0, count - 1)}`
      const fileSearch = await measureQuery(() => searchFiles(opened.db, stats.projectId, probe, 20))
      const symbolSearch = await measureQuery(() => searchSymbols(opened.db, stats.projectId, probe, 20))
      const changed = path.join(root, "src", "group-0", "file-0.ts")
      fs.writeFileSync(changed, `export function fn0() { return 1 }\nexport const changed = true\n`)
      const incrementalStarted = performance.now()
      await buildIndex({ root, db: opened.db, config, full: false, refresh: ["src/group-0/file-0.ts"] })
      const incrementalMs = performance.now() - incrementalStarted
      runs.push({
        totalMs,
        startupMs,
        phasesMs: stats.phasesMs,
        rss: process.resourceUsage().maxRSS * 1024,
        fileSearch,
        symbolSearch,
        incrementalMs,
      })
    } finally {
      opened.db.close()
    }
  }
  const totals = runs.map((run) => run.totalMs)
  const rss = Math.max(...runs.map((run) => run.rss))
  const summary = {
    fixtureFiles: count,
    iterations,
    indexedFiles: count,
    coldMs: runs[0]?.totalMs ?? 0,
    warmMs: runs.slice(1).map((run) => run.totalMs),
    totalMs: { p50: percentile(totals, 50), p95: percentile(totals, 95), min: Math.min(...totals), max: Math.max(...totals) },
    startupMs: { p50: percentile(runs.map((run) => run.startupMs), 50), p95: percentile(runs.map((run) => run.startupMs), 95) },
    incrementalMs: { p50: percentile(runs.map((run) => run.incrementalMs), 50), p95: percentile(runs.map((run) => run.incrementalMs), 95) },
    fileSearchMs: { p50: percentile(runs.map((run) => run.fileSearch.p50), 50), p95: percentile(runs.map((run) => run.fileSearch.p95), 95) },
    symbolSearchMs: { p50: percentile(runs.map((run) => run.symbolSearch.p50), 50), p95: percentile(runs.map((run) => run.symbolSearch.p95), 95) },
    phasesMs: {
      enumerate: percentile(runs.map((run) => run.phasesMs.enumerate ?? 0), 50),
      read: percentile(runs.map((run) => run.phasesMs.read ?? 0), 50),
      parse: percentile(runs.map((run) => run.phasesMs.parse ?? 0), 50),
      transaction: percentile(runs.map((run) => run.phasesMs.transaction ?? 0), 50),
      refs: percentile(runs.map((run) => run.phasesMs.refs ?? 0), 50),
      symbols: percentile(runs.map((run) => run.phasesMs.symbols ?? 0), 50),
      fileFts: percentile(runs.map((run) => run.phasesMs.fileFts ?? 0), 50),
    },
    maxRssBytes: rss,
    truncated: false,
    budgets: budget,
    budgetPass: percentile(totals, 95) <= budget.totalP95Ms && rss <= budget.maxRssBytes &&
      percentile(runs.map((run) => run.fileSearch.p95), 95) <= budget.queryP95Ms &&
      percentile(runs.map((run) => run.symbolSearch.p95), 95) <= budget.queryP95Ms &&
      percentile(runs.map((run) => run.incrementalMs), 95) <= budget.incrementalP95Ms,
    runs,
  }
  console.log(JSON.stringify(summary))
  if (!summary.budgetPass) process.exitCode = 1
} finally {
  fs.rmSync(root, { recursive: true, force: true })
}
