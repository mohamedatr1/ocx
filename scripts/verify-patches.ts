#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const patchDir = path.join(root, "patches")
const docPath = path.join(root, "docs/upstream/local-patches.md")
const doc = fs.readFileSync(docPath, "utf8")
const patchNames = fs.readdirSync(patchDir).filter((name) => name.endsWith(".patch")).sort()
if (patchNames.length === 0) throw new Error("no patch files found")

const sections = doc.split(/^## /m).slice(1).map((block) => [block.slice(0, 4), block] as const)
const byID = new Map(sections)
let failed = 0
for (const name of patchNames) {
  const id = name.slice(0, 4)
  if (!/^\d{4}$/.test(id)) throw new Error(`${name}: patch name must start with four digits`)
  const body = byID.get(id)
  if (!body) {
    console.error(`${name}: missing section in docs/upstream/local-patches.md`)
    failed++
    continue
  }
  for (const field of ["Owner", "Removal condition"]) {
    if (!new RegExp(`\\*\\*${field}:\\*\\*`).test(body)) {
      console.error(`${name}: missing **${field}:** in local-patches.md`)
      failed++
    }
  }
  const files = [...fs.readFileSync(path.join(patchDir, name), "utf8").matchAll(/^diff --git a\/(.+?) b\//gm)].map((m) => m[1]!)
  if (files.length === 0) {
    console.error(`${name}: no diff --git targets`)
    failed++
  }
}
for (const id of byID.keys()) {
  if (!patchNames.some((name) => name.startsWith(`${id}-`))) {
    console.error(`local-patches.md documents ${id}, but no matching patch exists`)
    failed++
  }
}
if (failed) process.exit(1)
console.log(`patch ownership check passed across ${patchNames.length} patches`)
