import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { classifyLicense, DEFAULT_LICENSE_POLICY, evaluateDependencyPolicy, policyFailures } from "./dependency-policy.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-dependency-policy-"))
function write(file: string, content: string) {
  const target = path.join(root, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
}
write("package.json", JSON.stringify({ name: "fixture", dependencies: { alpha: "1.0.0" }, devDependencies: { devtool: "1.0.0" } }))
write("overlay/packages/cli/src/use-alpha.ts", 'import alpha from "alpha"\n')
write("node_modules/alpha/package.json", JSON.stringify({ name: "alpha", version: "1.0.0", license: "MIT", dependencies: { beta: "1.0.0" } }))
write("node_modules/beta/package.json", JSON.stringify({ name: "beta", version: "1.0.0", license: "Apache-2.0" }))
write("node_modules/devtool/package.json", JSON.stringify({ name: "devtool", version: "1.0.0", license: "GPL-3.0" }))
write("node_modules/orphan/package.json", JSON.stringify({ name: "orphan", version: "1.0.0", license: "UNKNOWN" }))
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("dependency policy", () => {
  test("classifies SPDX expressions without treating unknown as allowed", () => {
    expect(classifyLicense("MIT")).toBe("allowed")
    expect(classifyLicense("(MIT OR GPL-3.0)")).toBe("allowed")
    expect(classifyLicense("GPL-3.0")).toBe("review")
    expect(classifyLicense("MIT AND GPL-3.0")).toBe("review")
    expect(classifyLicense("UNKNOWN")).toBe("missing")
    expect(classifyLicense("SEE LICENSE IN LICENSE")).toBe("missing")
  })

  test("derives runtime and dev-only reachability from manifests", () => {
    const report = evaluateDependencyPolicy(root)
    const byName = Object.fromEntries(report.packages.map((item) => [item.name, item]))
    expect(byName.alpha?.reachability).toBe("runtime")
    expect(byName.alpha?.importEvidence).toBe("source-import")
    expect(byName.beta?.reachability).toBe("runtime")
    expect(byName.beta?.importEvidence).toBe("manifest-only")
    expect(byName.devtool?.reachability).toBe("dev-only")
    expect(byName.orphan?.reachability).toBe("not-reached")
    expect(byName.devtool?.licenseStatus).toBe("review")
    expect(byName.orphan?.licenseStatus).toBe("missing")
    expect(report.summary.runtime).toBe(2)
    expect(report.summary.review).toBe(1)
  })

  test("fails only runtime review/denied/missing licenses", () => {
    const report = evaluateDependencyPolicy(root)
    expect(policyFailures(report).map((item) => item.name)).toEqual([])
    expect(DEFAULT_LICENSE_POLICY.allow).toContain("MIT")
  })
})
