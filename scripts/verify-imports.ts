#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const source = path.join(root, "overlay/packages/ocx/src")
const forbidden = [
  /from\s+["']@opencode\//,
  /import\(\s*["']@opencode\//,
  /from\s+["'](?:\.\.\/)+(?:core|cli|server|tui)\//,
]
const violations: string[] = []

function walk(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(absolute) : [absolute]
  })
}

for (const file of walk(source)) {
  if (!/\.(ts|tsx)$/.test(file)) continue
  const text = fs.readFileSync(file, "utf8")
  if (forbidden.some((pattern) => pattern.test(text))) violations.push(path.relative(root, file))
}
if (violations.length > 0) {
  console.error(`OCX service package imports upstream/private code:\n${violations.join("\n")}`)
  process.exit(1)
}
console.log("OCX service import boundary passed")
