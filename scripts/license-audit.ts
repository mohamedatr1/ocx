#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const modules = path.join(root, "upstream/node_modules")
const allowed = new Set([
  "MIT", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "BlueOak-1.0.0", "Unlicense", "CC0-1.0", "Python-2.0", "MPL-2.0",
  // Attribution licenses classified in docs/security/license-policy.md (notices in THIRD_PARTY_NOTICES.md).
  "CC-BY-4.0", "CC-BY-3.0", "MIT AND LGPL-2.1-or-later",
])
const review = new Set(["GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0", "EUPL-1.2", "CC-BY-SA-4.0"])
const rows: Array<{ package: string; version: string; license: string; status: string }> = []
function dirs(directory: string) {
  if (!fs.existsSync(directory)) return []
  return fs.readdirSync(directory, { withFileTypes: true }).filter((entry) => !entry.name.startsWith(".") && (entry.isDirectory() || entry.isSymbolicLink()))
}
for (const entry of dirs(modules)) {
  const packages = entry.name.startsWith("@") ? dirs(path.join(modules, entry.name)).map((child) => ({ name: `${entry.name}/${child.name}`, dir: path.join(modules, entry.name, child.name) })) : [{ name: entry.name, dir: path.join(modules, entry.name) }]
  for (const pkg of packages) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(pkg.dir, "package.json"), "utf8")) as { name?: string; version?: string; license?: string | { type?: string }; licenses?: Array<{ type?: string }> }
      const value = typeof data.license === "string" ? data.license : data.license?.type ?? data.licenses?.map((item) => item.type).filter(Boolean).join(" OR ") ?? "UNKNOWN"
      const excluded = /^@anthropic-ai\/claude-agent-sdk(?:-|$)/.test(data.name ?? pkg.name)
      const status = excluded ? "excluded" : allowed.has(value) ? "allowed" : review.has(value) ? "review" : value === "UNKNOWN" ? "missing" : "review"
      rows.push({ package: data.name ?? pkg.name, version: data.version ?? "?", license: value, status })
    } catch {}
  }
}
const summary = Object.fromEntries(["allowed", "excluded", "review", "missing"].map((status) => [status, rows.filter((row) => row.status === status).length]))
const report = { format: "ocx-license-audit", version: 1, generatedAt: new Date().toISOString(), modules, summary, findings: rows.filter((row) => row.status !== "allowed") }
const output = path.join(root, "reports/license-audit.json")
fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n")
console.log(JSON.stringify(report.summary, null, 2))
if (process.argv.includes("--strict") && (summary.review! > 0 || summary.missing! > 0)) process.exit(1)
