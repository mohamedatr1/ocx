#!/usr/bin/env bun
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Database } from "bun:sqlite"
import { packContext, retrieveContext, estimateTokens } from "../upstream/packages/ocx/src/context/pack.js"
import { projectKey } from "../upstream/packages/ocx/src/index/store.js"

const root = path.resolve(import.meta.dirname, "..")
const target = `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`
const binary = process.env.OCX_BIN ?? path.join(root, `artifacts/ocx-${target}/bin/ocx${process.platform === "win32" ? ".exe" : ""}`)
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-context-bench-"))
const home = path.join(fixture, ".ocx-home")
let db: Database | undefined
try {
  for (let index = 0; index < 200; index++) {
    fs.mkdirSync(path.join(fixture, "src"), { recursive: true })
    const symbol = index === 77 ? "needleSymbol" : `helper${index}`
    fs.writeFileSync(path.join(fixture, "src", `file-${index}.ts`), `export function ${symbol}(input: string) { return input.trim() }\n${"// filler\n".repeat(40)}`)
  }
  Bun.spawnSync({ cmd: ["git", "init", "-q"], cwd: fixture })
  const index = Bun.spawnSync({ cmd: [binary, "index", "build", "--json"], cwd: fixture, env: { ...process.env, OCX_HOME: home }, stdout: "pipe", stderr: "pipe" })
  if (index.exitCode !== 0) throw new Error(`index build failed: ${index.stderr.toString()}`)
  const indexPath = path.join(home, ".local", "share", "ocx", "index.db")
  db = new Database(indexPath)
  const id = projectKey(fixture)
  const query = "needleSymbol"
  const candidates = await retrieveContext({ index: { db, projectId: id }, query, limit: 12 })
  const fullBytes = fs.readdirSync(path.join(fixture, "src")).reduce((sum, file) => sum + fs.statSync(path.join(fixture, "src", file)).size, 0)
  const packed = packContext(candidates, { budgetTokens: 1200 })
  const targetFound = packed.items.some((item) => item.text.includes("needleSymbol"))
  const result = {
    format: "ocx-context-baseline",
    version: 1,
    generatedAt: new Date().toISOString(),
    query,
    fixtureFiles: 200,
    fullContextTokens: estimateTokens("x".repeat(fullBytes)),
    packedTokens: packed.tokens,
    tokenReduction: fullBytes > 0 ? Math.round((1 - packed.tokens / estimateTokens("x".repeat(fullBytes))) * 1000) / 1000 : 0,
    candidates: candidates.length,
    packedItems: packed.items.length,
    targetRecall: targetFound ? 1 : 0,
    cacheKey: packed.cacheKey,
    limitations: ["Quality is measured as target retrieval recall on a synthetic fixture, not as model task quality.", "Token counts use chars/4 estimates, not provider tokenizers."],
  }
  const output = path.join(root, "artifacts/context-baseline.json")
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + "\n")
  console.log(JSON.stringify(result, null, 2))
} finally {
  db?.close()
  fs.rmSync(fixture, { recursive: true, force: true })
}
