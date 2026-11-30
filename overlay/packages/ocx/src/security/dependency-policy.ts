import fs from "node:fs"
import path from "node:path"

export type LicenseStatus = "allowed" | "review" | "denied" | "missing"
export type Reachability = "runtime" | "dev-only" | "not-reached"

export type LicensePolicy = {
  readonly allow: readonly string[]
  readonly review: readonly string[]
  readonly deny: readonly string[]
}

export const DEFAULT_LICENSE_POLICY: LicensePolicy = {
  allow: ["MIT", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "BlueOak-1.0.0", "Unlicense", "CC0-1.0", "Python-2.0", "MPL-2.0"],
  review: ["GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0", "EUPL-1.2", "CC-BY-SA-4.0"],
  deny: [],
}

export type DependencyPackage = {
  readonly name: string
  readonly version: string
  readonly license: string
  readonly licenseStatus: LicenseStatus
  readonly reachability: Reachability
  readonly evidence: readonly string[]
  readonly importEvidence: "source-import" | "manifest-only" | "none"
  readonly importFiles: readonly string[]
  readonly path: string
}

export type DependencyPolicyReport = {
  readonly root: string
  readonly packages: readonly DependencyPackage[]
  readonly summary: Record<LicenseStatus, number> & Record<Reachability, number>
  readonly policy: LicensePolicy
  readonly unresolved: readonly string[]
}

type Manifest = {
  name?: string
  version?: string
  license?: string | { type?: string }
  licenses?: Array<{ type?: string }>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

function readJson(file: string): Manifest | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Manifest
  } catch {
    return undefined
  }
}

function licenseOf(manifest: Manifest): string {
  if (typeof manifest.license === "string") return manifest.license.trim() || "UNKNOWN"
  if (manifest.license && typeof manifest.license.type === "string") return manifest.license.type.trim() || "UNKNOWN"
  const legacy = manifest.licenses?.map((item) => item.type).filter(Boolean).join(" OR")
  return legacy?.trim() || "UNKNOWN"
}

function splitExpression(expression: string) {
  return expression
    .replace(/[()]/g, " ")
    .replace(/\s+(OR|AND|WITH)\s+/gi, " $1 ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Classify a simple SPDX expression. Unknown/SEE LICENSE is review, never silently allowed. */
export function classifyLicense(expression: string, policy: LicensePolicy = DEFAULT_LICENSE_POLICY): LicenseStatus {
  const tokens = splitExpression(expression)
  if (tokens.length === 0 || /^UNKNOWN$/i.test(expression.trim()) || /^SEE LICENSE/i.test(expression)) return "missing"
  const denied = tokens.filter((token) => policy.deny.some((item) => item.toLowerCase() === token.toLowerCase()))
  if (denied.length > 0) return "denied"
  const accepted = tokens.filter((token) => policy.allow.some((item) => item.toLowerCase() === token.toLowerCase()))
  const reviewed = tokens.filter((token) => policy.review.some((item) => item.toLowerCase() === token.toLowerCase()))
  const operator = tokens.includes("AND") ? "AND" : tokens.includes("OR") ? "OR" : "SINGLE"
  const licenceTokens = tokens.filter((token) => !["AND", "OR", "WITH"].includes(token.toUpperCase()))
  if (operator === "AND") {
    if (reviewed.length > 0) return "review"
    return licenceTokens.every((token) => policy.allow.some((item) => item.toLowerCase() === token.toLowerCase())) ? "allowed" : "missing"
  }
  if (accepted.length > 0) return "allowed"
  if (reviewed.length > 0) return "review"
  return "missing"
}

function packageDirectories(nodeModules: string): Array<{ name: string; dir: string }> {
  if (!fs.existsSync(nodeModules)) return []
  const result: Array<{ name: string; dir: string }> = []
  for (const entry of fs.readdirSync(nodeModules, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
    if (entry.name.startsWith("@")) {
      const scope = path.join(nodeModules, entry.name)
      if (!fs.existsSync(scope)) continue
      for (const child of fs.readdirSync(scope, { withFileTypes: true })) {
        if (child.isDirectory() || child.isSymbolicLink()) result.push({ name: `${entry.name}/${child.name}`, dir: path.join(scope, child.name) })
      }
      continue
    }
    result.push({ name: entry.name, dir: path.join(nodeModules, entry.name) })
  }
  return result
}

function installedPackages(root: string) {
  const result = new Map<string, { dir: string; manifest: Manifest }>()
  const candidates = [path.join(root, "node_modules"), path.join(root, "upstream/node_modules"), path.join(root, "overlay/node_modules")]
  const bunStore = path.join(root, "upstream/node_modules/.bun")
  if (fs.existsSync(bunStore)) {
    for (const entry of fs.readdirSync(bunStore, { withFileTypes: true })) {
      if (entry.isDirectory()) candidates.push(path.join(bunStore, entry.name, "node_modules"))
    }
  }
  for (const candidate of candidates) {
    for (const pkg of packageDirectories(candidate)) {
      if (result.has(pkg.name)) continue
      const manifest = readJson(path.join(pkg.dir, "package.json"))
      if (manifest) result.set(pkg.name, { dir: pkg.dir, manifest })
    }
  }
  return result
}

function sourceImports(root: string): Map<string, string[]> {
  const result = new Map<string, string[]>()
  const roots = [path.join(root, "overlay/packages"), path.join(root, "scripts"), path.join(root, "upstream/packages"), path.join(root, "upstream/script")]
  const pattern = /(?:from\s*["']|require\(\s*["']|import\(\s*["'])(@?[^"'\s]+)/g
  const visit = (directory: string) => {
    if (!fs.existsSync(directory)) return
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue
      const target = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        visit(target)
        continue
      }
      if (!/\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) continue
      let text: string
      try { text = fs.readFileSync(target, "utf8") } catch { continue }
      for (const match of text.matchAll(pattern)) {
        const specifier = match[1]
        if (!specifier || specifier.startsWith(".") || specifier.startsWith("/")) continue
        const name = specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0]!
        const files = result.get(name) ?? []
        files.push(path.relative(root, target).replaceAll("\\", "/"))
        result.set(name, files)
      }
    }
  }
  for (const directory of roots) visit(directory)
  return result
}

function manifestPaths(root: string) {
  return [
    path.join(root, "package.json"),
    path.join(root, "overlay/packages/cli/package.json"),
    path.join(root, "overlay/packages/ocx/package.json"),
    path.join(root, "upstream/packages/cli/package.json"),
    path.join(root, "upstream/packages/ocx/package.json"),
  ]
}

/** Derive a conservative dependency graph from installed packages and declared manifests. */
export function evaluateDependencyPolicy(
  root: string,
  policy: LicensePolicy = DEFAULT_LICENSE_POLICY,
): DependencyPolicyReport {
  const resolved = path.resolve(root)
  const installed = installedPackages(resolved)
  const runtime = new Set<string>()
  const dev = new Set<string>()
  const evidence = new Map<string, string[]>()
  const add = (name: string, set: Set<string>, why: string) => {
    if (!installed.has(name)) return
    if (runtime.has(name)) return
    set.add(name)
    const list = evidence.get(name) ?? []
    list.push(why)
    evidence.set(name, list)
  }
  const manifests = manifestPaths(resolved).flatMap((file) => {
    const manifest = readJson(file)
    return manifest ? [{ file, manifest }] : []
  })
  for (const { file, manifest } of manifests) {
    for (const name of Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies })) add(name, runtime, file)
    for (const name of Object.keys(manifest.devDependencies ?? {})) add(name, dev, file)
  }
  const visit = (set: Set<string>, why: (name: string) => string) => {
    const queue = [...set]
    while (queue.length > 0) {
      const name = queue.shift()!
      const pkg = installed.get(name)
      if (!pkg) continue
      for (const dependency of Object.keys({ ...pkg.manifest.dependencies, ...pkg.manifest.optionalDependencies })) {
        if (runtime.has(dependency)) continue
        add(dependency, set, why(name))
        if (set.has(dependency)) queue.push(dependency)
      }
    }
  }
  visit(runtime, (name) => `dependency of ${name}`)
  visit(dev, (name) => `dev dependency of ${name}`)
  const unresolved = new Set<string>()
  for (const { manifest } of manifests) {
    for (const name of Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies, ...manifest.devDependencies })) {
      if (!installed.has(name)) unresolved.add(name)
    }
  }
  const imports = sourceImports(resolved)
  const packages: DependencyPackage[] = [...installed.entries()].map(([name, pkg]) => {
    const license = licenseOf(pkg.manifest)
    const reachability: Reachability = runtime.has(name) ? "runtime" : dev.has(name) ? "dev-only" : "not-reached"
    return {
      name,
      version: pkg.manifest.version ?? "?",
      license,
      licenseStatus: classifyLicense(license, policy),
      reachability,
      evidence: evidence.get(name) ?? ["not reachable from entry manifests"],
      importEvidence: (imports.has(name) ? "source-import" : runtime.has(name) || dev.has(name) ? "manifest-only" : "none") as "source-import" | "manifest-only" | "none",
      importFiles: [...(imports.get(name) ?? [])].slice(0, 10),
      path: path.relative(resolved, pkg.dir).replaceAll("\\", "/"),
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
  const summary = {
    allowed: packages.filter((item) => item.licenseStatus === "allowed").length,
    review: packages.filter((item) => item.licenseStatus === "review").length,
    denied: packages.filter((item) => item.licenseStatus === "denied").length,
    missing: packages.filter((item) => item.licenseStatus === "missing").length,
    runtime: packages.filter((item) => item.reachability === "runtime").length,
    "dev-only": packages.filter((item) => item.reachability === "dev-only").length,
    "not-reached": packages.filter((item) => item.reachability === "not-reached").length,
  }
  return { root: resolved, packages, summary, policy, unresolved: [...unresolved].sort() }
}

export function policyFailures(report: DependencyPolicyReport) {
  return report.packages.filter((item) => item.reachability === "runtime" && (item.licenseStatus === "review" || item.licenseStatus === "denied" || item.licenseStatus === "missing"))
}
