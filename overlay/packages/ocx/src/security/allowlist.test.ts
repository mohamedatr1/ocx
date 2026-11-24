import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { allowlisted, loadSecretAllowlist, repoSecretAllowlist } from "./allowlist.js"
import { scanFiles } from "./secrets.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-allowlist-"))
fs.writeFileSync(path.join(root, ".ocxsecretignore"), "fixtures/**\n")
fs.mkdirSync(path.join(root, "fixtures"), { recursive: true })
fs.mkdirSync(path.join(root, "src"), { recursive: true })
fs.writeFileSync(path.join(root, "fixtures", "fake.ts"), "const token = 'ghp_" + "e".repeat(36) + "'\n")
fs.writeFileSync(path.join(root, "src", "real.ts"), "const token = 'ghp_" + "f".repeat(36) + "'\n")

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("secret allowlist", () => {
  test("does not honor a repository-controlled ignore file", () => {
    expect(repoSecretAllowlist(root)).toBe(path.join(root, ".ocxsecretignore"))
    const result = scanFiles(root, ["fixtures/fake.ts", "src/real.ts"])
    expect(result.skipped).toBe(0)
    expect(result.allowlisted).toBe(0)
    expect(result.findings).toHaveLength(2)
  })

  test("skips only explicit trusted allowlist entries", () => {
    const result = scanFiles(root, ["fixtures/fake.ts", "src/real.ts"], { allowlist: ["fixtures/fake.ts"] })
    expect(result.allowlisted).toBe(1)
    expect(result.findings).toHaveLength(1)
    expect(result.findings[0]?.file).toBe("src/real.ts")
  })

  test("loads a trusted user file and rejects unsafe paths", () => {
    const file = path.join(root, "trusted-allowlist")
    fs.writeFileSync(file, "fixtures/**\n# comment\n")
    const patterns = loadSecretAllowlist(file)
    expect(patterns).toEqual(["fixtures/**"])
    expect(allowlisted("fixtures/fake.ts", patterns)).toBe(true)
    fs.writeFileSync(file, "../outside/**\n")
    expect(() => loadSecretAllowlist(file)).toThrow(/unsafe/)
  })
})
