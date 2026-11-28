#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"
import { evaluateDependencyPolicy, policyFailures } from "../overlay/packages/ocx/src/security/dependency-policy"

const root = path.resolve(import.meta.dirname, "..")
const report = evaluateDependencyPolicy(root)
const output = path.join(root, "reports/dependency-policy.json")
fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n")
console.log(JSON.stringify(report.summary, null, 2))
const failures = policyFailures(report)
if (failures.length > 0) {
  console.error(`runtime license policy failures: ${failures.map((item) => `${item.name} (${item.license})`).join(", ")}`)
  if (process.argv.includes("--strict")) process.exit(1)
}
