import fs from "node:fs"
import path from "node:path"
import type { OcxPaths, OpencodePaths } from "../paths.js"
import { opencodePaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { backupFile, writeFileAtomic } from "../util/fs.js"
import { editJsonc, parseJsonc } from "../util/json.js"

export type PermissionRule = { action: string; resource: string; effect: "allow" | "deny" | "ask" }
export type PolicyRule = { action: string; resource: string; effect: "allow" | "deny" }

// Conservative, opt-in rules. They intentionally start with "ask" for broad capabilities and
// reserve hard denies for narrow catastrophic command patterns.
export const OCX_PERMISSION_RULES: readonly PermissionRule[] = [
  { action: "external_directory", resource: "*", effect: "ask" },
  { action: "read", resource: "**/.env*", effect: "ask" },
  { action: "read", resource: "**/*.pem", effect: "ask" },
  { action: "read", resource: "**/**/id_rsa*", effect: "ask" },
  { action: "read", resource: "**/.ssh/**", effect: "ask" },
  { action: "edit", resource: "**/.env*", effect: "ask" },
  { action: "edit", resource: "**/*.pem", effect: "ask" },
  { action: "edit", resource: "**/.ssh/**", effect: "ask" },
  { action: "shell", resource: "git push*", effect: "ask" },
  { action: "shell", resource: "git push --force*", effect: "deny" },
  { action: "shell", resource: "git push -f*", effect: "deny" },
  { action: "shell", resource: "git * push --force*", effect: "deny" },
  { action: "shell", resource: "git reset --hard*", effect: "ask" },
  { action: "shell", resource: "npm publish*", effect: "ask" },
  { action: "shell", resource: "bun publish*", effect: "ask" },
  { action: "webfetch", resource: "*", effect: "ask" },
]

export const OCX_POLICY_RULES: readonly PolicyRule[] = [
  { action: "tool.use", resource: "shell:rm -rf /", effect: "deny" },
  { action: "tool.use", resource: "shell:rm -rf /*", effect: "deny" },
  { action: "tool.use", resource: "shell:rm -rf ~*", effect: "deny" },
  { action: "tool.use", resource: "shell:mkfs*", effect: "deny" },
  { action: "tool.use", resource: "shell:dd if=* of=/dev/*", effect: "deny" },
  { action: "tool.use", resource: "shell:git push --force*", effect: "deny" },
  { action: "tool.use", resource: "shell:git push -f*", effect: "deny" },
  { action: "tool.use", resource: "shell:git -C * push --force*", effect: "deny" },
  { action: "tool.use", resource: "shell:git -C * push -f*", effect: "deny" },
]

export type OpenCodeConfigFile = { path: string; exists: boolean; data: Record<string, unknown> }

export function opencodeConfigFile(paths: OpencodePaths) {
  const candidates = [path.join(paths.config, "opencode.jsonc"), path.join(paths.config, "opencode.json")]
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0]
}

export async function readOpencodeConfig(file: string): Promise<OpenCodeConfigFile> {
  if (!fs.existsSync(file)) return { path: file, exists: false, data: {} }
  const text = fs.readFileSync(file, "utf8")
  const data = parseJsonc<Record<string, unknown>>(text, file)
  return { path: file, exists: true, data }
}

export function projectConfigFiles(cwd: string) {
  const candidates = [
    path.join(cwd, ".opencode", "opencode.jsonc"),
    path.join(cwd, ".opencode", "opencode.json"),
    path.join(cwd, "opencode.jsonc"),
    path.join(cwd, "opencode.json"),
  ]
  return candidates.filter((file) => fs.existsSync(file))
}

function sameRule(a: unknown, b: unknown) {
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  return left.action === right.action && left.resource === right.resource && left.effect === right.effect
}

function mergeRules<T extends { action: string; resource: string; effect: string }>(existing: unknown, rules: readonly T[]) {
  const current = Array.isArray(existing) ? existing : []
  const added: T[] = []
  for (const rule of rules) {
    if (!current.some((item) => sameRule(item, rule))) added.push(rule)
  }
  return { rules: [...current, ...added], added: added.length }
}

function removeRules(existing: unknown, rules: readonly { action: string; resource: string; effect: string }[]) {
  if (!Array.isArray(existing)) return { rules: existing, removed: 0 }
  const kept = existing.filter((item) => !rules.some((rule) => sameRule(item, rule)))
  return { rules: kept, removed: existing.length - kept.length }
}

export async function installProfile(ocxPaths: OcxPaths, opencode: OpencodePaths) {
  const file = opencodeConfigFile(opencode)
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "{}\n"
  const data = parseJsonc<Record<string, unknown>>(text, file)
  const permissions = mergeRules(data.permissions, OCX_PERMISSION_RULES)
  const policies = mergeRules(data.policies, OCX_POLICY_RULES)
  if (permissions.added === 0 && policies.added === 0) {
    return { file, addedPermissions: 0, addedPolicies: 0, backup: undefined, changed: false }
  }
  let next = editJsonc(text, ["permissions"], permissions.rules)
  next = editJsonc(next, ["policies"], policies.rules)
  const backup = backupFile(file, ocxPaths.backups)
  await writeFileAtomic(file, next.endsWith("\n") ? next : next + "\n")
  return { file, addedPermissions: permissions.added, addedPolicies: policies.added, backup, changed: true }
}

export async function uninstallProfile(ocxPaths: OcxPaths, opencode: OpencodePaths) {
  const file = opencodeConfigFile(opencode)
  if (!fs.existsSync(file)) return { file, removedPermissions: 0, removedPolicies: 0, backup: undefined, changed: false }
  const text = fs.readFileSync(file, "utf8")
  const data = parseJsonc<Record<string, unknown>>(text, file)
  const permissions = removeRules(data.permissions, OCX_PERMISSION_RULES)
  const policies = removeRules(data.policies, OCX_POLICY_RULES)
  if (permissions.removed === 0 && policies.removed === 0) {
    return { file, removedPermissions: 0, removedPolicies: 0, backup: undefined, changed: false }
  }
  let next = editJsonc(text, ["permissions"], permissions.rules)
  next = editJsonc(next, ["policies"], policies.rules)
  const backup = backupFile(file, ocxPaths.backups)
  await writeFileAtomic(file, next.endsWith("\n") ? next : next + "\n")
  return { file, removedPermissions: permissions.removed, removedPolicies: policies.removed, backup, changed: true }
}

export type EffectivePolicy = {
  file: string
  source: "global" | "project"
  permissions: PermissionRule[]
  policies: PolicyRule[]
}

export async function effectivePolicy(cwd: string, env: NodeJS.ProcessEnv = process.env): Promise<EffectivePolicy[]> {
  const opencode = opencodePaths(env)
  const globalFile = opencodeConfigFile(opencode)
  const result: EffectivePolicy[] = []
  const read = async (file: string, source: "global" | "project") => {
    const config = await readOpencodeConfig(file)
    if (!config.exists) return
    const permissions = Array.isArray(config.data.permissions) ? (config.data.permissions as PermissionRule[]) : []
    const policies = Array.isArray(config.data.policies) ? (config.data.policies as PolicyRule[]) : []
    result.push({ file, source, permissions, policies })
  }
  await read(globalFile, "global")
  for (const file of projectConfigFiles(cwd)) await read(file, "project")
  return result
}

export function profileEnabled(effective: EffectivePolicy[]) {
  return effective.some((document) =>
    [...document.permissions, ...document.policies].some((rule) =>
      [...OCX_PERMISSION_RULES, ...OCX_POLICY_RULES].some((expected) => sameRule(rule, expected)),
    ),
  )
}

export function assertProfileEditable(file: string) {
  if (!file.endsWith(".json") && !file.endsWith(".jsonc")) {
    throw new OcxError("profile-file", `refusing to edit a non-JSON config file: ${file}`, 2)
  }
}

export const SECURITY_PROFILES = ["read-only", "project-write", "controlled-shell", "full-access"] as const
export type SecurityProfile = (typeof SECURITY_PROFILES)[number]

export type ProfileRules = {
  readonly permissions: readonly PermissionRule[]
  readonly policies: readonly PolicyRule[]
}

/**
 * Named permission profiles. Every profile retains the catastrophic baseline
 * policies; no profile grants unrestricted destructive shell execution.
 */
export function profileRules(name: SecurityProfile): ProfileRules {
  const baseline = [...OCX_POLICY_RULES]
  if (name === "read-only") {
    return {
      permissions: [
        { action: "edit", resource: "*", effect: "deny" },
        { action: "shell", resource: "*", effect: "deny" },
        { action: "webfetch", resource: "*", effect: "ask" },
      ],
      policies: baseline,
    }
  }
  if (name === "project-write") {
    return {
      permissions: [
        { action: "edit", resource: "*", effect: "allow" },
        { action: "external_directory", resource: "*", effect: "deny" },
        { action: "shell", resource: "*", effect: "ask" },
      ],
      policies: baseline,
    }
  }
  if (name === "controlled-shell") {
    return {
      permissions: [
        { action: "edit", resource: "*", effect: "ask" },
        { action: "shell", resource: "*", effect: "ask" },
        { action: "external_directory", resource: "*", effect: "ask" },
      ],
      policies: baseline,
    }
  }
  return {
    permissions: [
      { action: "edit", resource: "*", effect: "allow" },
      { action: "shell", resource: "*", effect: "allow" },
      { action: "external_directory", resource: "*", effect: "ask" },
    ],
    policies: baseline,
  }
}

export function profileHasBaseline(name: SecurityProfile) {
  const rules = profileRules(name)
  return OCX_POLICY_RULES.every((expected) => rules.policies.some((rule) => sameRule(rule, expected)))
}
