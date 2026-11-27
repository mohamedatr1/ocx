#!/usr/bin/env bun
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { defaultConfig } from "../packages/ocx/src/config.ts"
import { openIndex } from "../packages/ocx/src/index/store.ts"
import { buildIndex } from "../packages/ocx/src/index/builder.ts"
import { estimateTokens, packContext, retrieveContext } from "../packages/ocx/src/context/pack.ts"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-context-quality-"))
const paths = { root, indexDb: path.join(root, "index.db"), backups: path.join(root, "backups"), data: root, tmp: path.join(root, "tmp") }
const files: Record<string, string> = {
  "src/auth.ts": "export function login(user: string, password: string) { return verifyToken(user, password) }\nexport function verifyToken(user: string, password: string) { return user.length > 0 && password.length > 8 }\n",
  "src/session.ts": "import { verifyToken } from \"./auth\"\nexport function createSession(user: string) { return verifyToken(user, user) ? { user, expires: Date.now() + 3600_000 } : null }\n",
  "src/billing.ts": "export function chargeInvoice(customer: string, cents: number) { if (cents <= 0) throw new Error(\"invalid amount\"); return { customer, cents, status: \"charged\" } }\nexport function refundInvoice(id: string) { return { id, status: \"refunded\" } }\n",
  "src/indexer.ts": "export function buildIndex(files: string[]) { return files.map((file) => ({ file, symbols: [] })) }\nexport function refreshIndex(paths: string[]) { return buildIndex(paths) }\n",
  "src/router.ts": "export type Route = { provider: string; model: string }\nexport function routeTask(task: string): Route { return task.includes(\"image\") ? { provider: \"vision\", model: \"v1\" } : { provider: \"text\", model: \"v1\" } }\n",
  "src/security.ts": "export function redactSecrets(input: string) { return input.replace(/(sk|ghp)_[A-Za-z0-9]+/g, \"[redacted]\") }\nexport function allowPath(path: string) { return !path.includes(\"..\") }\n",
  "src/voice.ts": "export function transcribe(audio: string) { return { audio, text: \"\" } }\nexport function detectLanguage(text: string) { return text.includes(\"bonjour\") ? \"fr\" : \"en\" }\n",
  "src/memory.ts": "export type Memory = { id: string; text: string; confidence: number }\nexport function proposeMemory(text: string): Memory { return { id: crypto.randomUUID(), text, confidence: 0.5 } }\n",
  "src/workflow.ts": "export function startWorkflow(task: string) { return { task, phase: \"checkpoint\", cancelled: false } }\nexport function cancelWorkflow(id: string) { return { id, cancelled: true } }\n",
  "test/auth.test.ts": "import { login } from \"../src/auth\"\nconsole.log(login(\"alice\", \"correct-horse\"))\n",
}
for (const [file, content] of Object.entries(files)) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), content)
}
const config = defaultConfig()
const opened = openIndex(paths as never)
const stats = await buildIndex({ root, db: opened.db, config, full: true })
const tasks = [
  ["login", "src/auth.ts"],
  ["createSession", "src/session.ts"],
  ["chargeInvoice", "src/billing.ts"],
  ["buildIndex", "src/indexer.ts"],
  ["routeTask", "src/router.ts"],
  ["redactSecrets", "src/security.ts"],
  ["transcribe", "src/voice.ts"],
  ["proposeMemory", "src/memory.ts"],
  ["startWorkflow", "src/workflow.ts"],
  ["login test", "test/auth.test.ts"],
] as const
const fullText = Object.values(files).join("\n\n")
const fullTokens = estimateTokens(fullText)
const rows: string[] = []
let covered = 0
for (const [query, required] of tasks) {
  const candidates = await retrieveContext({ index: { db: opened.db, projectId: stats.projectId }, query, limit: 12 })
  const packed = packContext(candidates, { budgetTokens: 80, maxItems: 12 })
  const hit = packed.items.some((item) => item.id === `file:${required}` || item.text.includes(required))
  if (hit) covered++
  rows.push(`| ${query} | ${required} | ${hit ? "yes" : "no"} | ${packed.tokens} |`)
}
console.log(`# Packed vs full context baseline\n`)
console.log(`Fixture files: ${Object.keys(files).length}; indexed: ${stats.indexed}; full tokens: ${fullTokens}; packed budget: 80.\n`)
console.log(`| Engineering task | Required file | In packed context | Packed tokens |`)
console.log(`| --- | --- | --- | ---: |`)
console.log(rows.join("\n"))
console.log(`\nCoverage: ${covered}/${tasks.length}; packed/full token ratio: ${(80 / fullTokens).toFixed(2)} budget cap.\n`)
console.log("Limitations: this measures context sufficiency and retrieval, not model answer quality; token counts are chars/4 estimates.")
opened.db.close()
fs.rmSync(root, { recursive: true, force: true })
