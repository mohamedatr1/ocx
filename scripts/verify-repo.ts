#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const files = Bun.spawnSync({ cmd: ["git", "ls-files"], cwd: root, stdout: "pipe" }).stdout.toString().split(/\r?\n/).filter(Boolean)
const text = new Set([".md", ".ts", ".tsx", ".js", ".json", ".yml", ".yaml", ".sh", ".ps1", ".txt", ".lock"])
const forbidden = [
  { pattern: /F:\\ocx\b/i, message: "maintainer-machine path F:\\ocx" },
  { pattern: /C:\\Users\\/i, message: "absolute Windows user path" },
  { pattern: /IT DOCTOR/i, message: "maintainer user name" },
  { pattern: /BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY/i, message: "private key material" },
  { pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}/, message: "GitHub token" },
  { pattern: /\bsk-[A-Za-z0-9]{20,}/, message: "API key" },
]

const problems: string[] = []
for (const file of files) {
  if (file === "scripts/verify-repo.ts") continue
  if (!text.has(path.extname(file).toLowerCase())) continue
  const absolute = path.join(root, file)
  if (!fs.existsSync(absolute)) continue
  const content = fs.readFileSync(absolute, "utf8")
  for (const rule of forbidden) {
    if (rule.pattern.test(content)) problems.push(`${file}: ${rule.message}`)
  }
}

for (const required of ["upstream", "artifacts", "node_modules", ".cache"]) {
  if (files.some((file) => file === required || file.startsWith(`${required}/`))) {
    problems.push(`${required} must not be tracked`)
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"))
  process.exit(1)
}
console.log(`repository check passed across ${files.length} tracked files`)
