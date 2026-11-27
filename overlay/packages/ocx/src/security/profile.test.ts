import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths, type OpencodePaths } from "../paths.js"
import { installProfile, OCX_PERMISSION_RULES, OCX_POLICY_RULES, profileEnabled, profileHasBaseline, profileRules, uninstallProfile, effectivePolicy } from "./profile.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-profile-test-"))
const ocxPaths = resolvePaths(
  {
    OCX_DATA_DIR: path.join(root, "data"),
    OCX_CONFIG_DIR: path.join(root, "config"),
    OCX_STATE_DIR: path.join(root, "state"),
    OCX_TMP_DIR: path.join(root, "tmp"),
    OCX_CACHE_DIR: path.join(root, "cache"),
  },
  root,
)
const opencode: OpencodePaths = {
  home: root,
  data: path.join(root, "opencode-data"),
  config: path.join(root, "opencode-config"),
  state: path.join(root, "opencode-state"),
  cache: path.join(root, "opencode-cache"),
  tmp: path.join(root, "opencode-tmp"),
  db: path.join(root, "opencode.db"),
  cliConfig: path.join(root, "opencode-config", "cli.json"),
}
fs.mkdirSync(opencode.config, { recursive: true })
const file = path.join(opencode.config, "opencode.jsonc")
fs.writeFileSync(
  file,
  `{\n  // keep this comment\n  "custom": { "keep": true },\n  "permissions": [\n    { "action": "read", "resource": "docs/**", "effect": "allow" }\n  ]\n}\n`,
)

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("optional security profile", () => {
  test("installs additively and preserves unrelated config", async () => {
    const result = await installProfile(ocxPaths, opencode)
    expect(result.changed).toBe(true)
    expect(result.addedPermissions).toBe(OCX_PERMISSION_RULES.length)
    expect(result.addedPolicies).toBe(OCX_POLICY_RULES.length)
    expect(result.backup).toBeTruthy()
    const text = fs.readFileSync(file, "utf8")
    expect(text).toContain("// keep this comment")
    expect(text).toContain('"custom"')
    expect(text).toContain('"docs/**"')
    const data = JSON.parse(text.replace("// keep this comment", "")) as { permissions: unknown[]; policies: unknown[] }
    expect(data.permissions.length).toBe(OCX_PERMISSION_RULES.length + 1)
    expect(data.policies.length).toBe(OCX_POLICY_RULES.length)
  })

  test("is idempotent", async () => {
    const result = await installProfile(ocxPaths, opencode)
    expect(result.changed).toBe(false)
    expect(result.addedPermissions).toBe(0)
  })

  test("removes only OCX-owned rules", async () => {
    const result = await uninstallProfile(ocxPaths, opencode)
    expect(result.changed).toBe(true)
    expect(result.removedPermissions).toBe(OCX_PERMISSION_RULES.length)
    expect(result.removedPolicies).toBe(OCX_POLICY_RULES.length)
    const text = fs.readFileSync(file, "utf8")
    expect(text).toContain('"docs/**"')
    expect(text).toContain("// keep this comment")
    const data = JSON.parse(text.replace("// keep this comment", "")) as { permissions: unknown[]; policies: unknown[] }
    expect(data.permissions).toHaveLength(1)
    expect(data.policies).toHaveLength(0)
  })

  test("detects installed rules from an effective policy set", async () => {
    const policy = await effectivePolicy(root, { ...process.env, OPENCODE_CONFIG_DIR: opencode.config })
    expect(policy.length).toBeGreaterThan(0)
    expect(profileEnabled(policy)).toBe(false)
    await installProfile(ocxPaths, opencode)
    const installed = await effectivePolicy(root, { ...process.env, OPENCODE_CONFIG_DIR: opencode.config })
    expect(profileEnabled(installed)).toBe(true)
  })
})

test("read-only profile denies edit and shell while retaining baseline denies", () => {
  const rules = profileRules("read-only")
  expect(rules.permissions.some((rule) => rule.action === "edit" && rule.effect === "deny")).toBe(true)
  expect(rules.permissions.some((rule) => rule.action === "shell" && rule.effect === "deny")).toBe(true)
  expect(profileHasBaseline("read-only")).toBe(true)
})

test("every named profile keeps catastrophic baseline denies", () => {
  for (const name of ["read-only", "project-write", "controlled-shell", "full-access"] as const) {
    expect(profileHasBaseline(name)).toBe(true)
  }
  expect(profileRules("full-access").policies.some((rule) => rule.resource === "shell:rm -rf /" && rule.effect === "deny")).toBe(true)
})
