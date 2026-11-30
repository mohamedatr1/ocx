import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { defaultConfig } from "../overlay/packages/ocx/src/config"
import { openIndex } from "../overlay/packages/ocx/src/index/store"
import { buildIndex } from "../overlay/packages/ocx/src/index/builder"

const count = Math.max(1, Number(process.argv[2] ?? 1000))
const root = fs.mkdtempSync(path.join(os.tmpdir(), `ocx-scale-${count}-`))
const paths = { root, indexDb: path.join(root, "index.db"), backups: path.join(root, "backups"), data: root, tmp: path.join(root, "tmp") }
const opened = openIndex(paths as never)
try {
  for (let index = 0; index < count; index++) {
    const dir = path.join(root, "src", `group-${Math.floor(index / 100)}`)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, `file-${index}.ts`), `export function fn${index}() { return ${index} }\n`)
  }
  const config = defaultConfig()
  config.index.maxFiles = Math.max(config.index.maxFiles, count + 10)
  const started = performance.now()
  const stats = await buildIndex({ root, db: opened.db, config, full: true })
  const total = performance.now() - started
  const files = opened.db.query("SELECT COUNT(*) AS count FROM files").get() as { count: number }
  const symbols = opened.db.query("SELECT COUNT(*) AS count FROM symbols").get() as { count: number }
  console.log(JSON.stringify({
    fixtureFiles: count,
    indexedFiles: files.count,
    indexedSymbols: symbols.count,
    totalMs: Math.round(total),
    phasesMs: stats.phasesMs,
    peakRssBytes: process.memoryUsage().rss,
    truncated: stats.truncated,
  }))
} finally {
  opened.db.close()
  fs.rmSync(root, { recursive: true, force: true })
}
