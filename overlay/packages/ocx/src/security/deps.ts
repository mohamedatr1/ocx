import fs from "node:fs"
import path from "node:path"
import { OcxError } from "../util/errors.js"
import { parseJsonc } from "../util/json.js"
import { safeFetch } from "./network-policy.js"

export type PackageRef = {
  readonly name: string
  readonly version: string
  readonly ecosystem: "npm" | "crates.io" | "Go"
  readonly source: string
}

export type DependencyFinding = {
  readonly package: string
  readonly version: string
  readonly ecosystem: string
  readonly id: string
  readonly aliases: string[]
  readonly summary: string
  readonly severity: string
  readonly fixed?: string[]
}

export type DependencyReport = {
  readonly lockfile: string | null
  readonly packages: PackageRef[]
  readonly findings: DependencyFinding[]
  readonly online: boolean
  readonly notes: string[]
}

export async function scanDependencies(root: string, options: { online?: boolean } = {}): Promise<DependencyReport> {
  const resolved = path.resolve(root)
  const notes: string[] = []
  const found: PackageRef[] = []
  let lockfile: string | null = null

  for (const candidate of ["bun.lock", "package-lock.json", "Cargo.lock", "go.sum"]) {
    const file = path.join(resolved, candidate)
    if (!fs.existsSync(file)) continue
    lockfile = candidate
    if (candidate === "bun.lock") found.push(...parseBunLock(file, notes))
    if (candidate === "package-lock.json") found.push(...parsePackageLock(file, notes))
    if (candidate === "Cargo.lock") found.push(...parseCargoLock(file, notes))
    if (candidate === "go.sum") found.push(...parseGoSum(file, notes))
    break
  }

  if (!lockfile) {
    notes.push("no supported lockfile found (bun.lock, package-lock.json, Cargo.lock, go.sum)")
    return { lockfile: null, packages: [], findings: [], online: false, notes }
  }

  const packages = dedupe(found)
  const suspicious = packages.filter((item) => /^(?:git\+|https?:|file:|link:)/.test(item.version))
  if (suspicious.length > 0) notes.push(`${suspicious.length} package(s) use non-registry sources; review them in the lockfile`)

  if (!options.online) {
    notes.push("vulnerability lookup is offline by default; re-run with --online to query OSV")
    return { lockfile, packages, findings: [], online: false, notes }
  }

  const findings = await queryOsv(packages)
  return { lockfile, packages, findings, online: true, notes }
}

function parseBunLock(file: string, notes: string[]): PackageRef[] {
  const text = fs.readFileSync(file, "utf8")
  const data = parseJsonc<{ packages?: Record<string, unknown[]> }>(text, file)
  const result: PackageRef[] = []
  for (const entry of Object.values(data.packages ?? {})) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string") continue
    const spec = entry[0]
    const split = spec.lastIndexOf("@")
    if (split <= 0) {
      notes.push(`could not parse bun.lock package spec: ${spec}`)
      continue
    }
    result.push({
      name: spec.slice(0, split),
      version: spec.slice(split + 1),
      ecosystem: "npm",
      source: file,
    })
  }
  return result
}

function parsePackageLock(file: string, notes: string[]): PackageRef[] {
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as {
    packages?: Record<string, { version?: string; name?: string; resolved?: string }>
  }
  const result: PackageRef[] = []
  for (const [key, value] of Object.entries(data.packages ?? {})) {
    if (!key.includes("node_modules/") || !value.version) continue
    const name = key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length)
    result.push({ name, version: value.version, ecosystem: "npm", source: file })
  }
  if (result.length === 0) notes.push("package-lock.json had no package entries")
  return result
}

function parseCargoLock(file: string, notes: string[]): PackageRef[] {
  const text = fs.readFileSync(file, "utf8")
  const result: PackageRef[] = []
  for (const block of text.split("[[package]]").slice(1)) {
    const name = /^\s*name\s*=\s*"([^"]+)"/m.exec(block)?.[1]
    const version = /^\s*version\s*=\s*"([^"]+)"/m.exec(block)?.[1]
    if (name && version) result.push({ name, version, ecosystem: "crates.io", source: file })
  }
  if (result.length === 0) notes.push("Cargo.lock had no package entries")
  return result
}

function parseGoSum(file: string, notes: string[]): PackageRef[] {
  const result: PackageRef[] = []
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^(\S+)\s+(v\S+)\/go\.mod\s+h1:/.exec(line)
    if (match?.[1] && match[2]) result.push({ name: match[1], version: match[2], ecosystem: "Go", source: file })
  }
  if (result.length === 0) notes.push("go.sum had no module entries")
  return result
}

function dedupe(packages: PackageRef[]) {
  const seen = new Set<string>()
  return packages.filter((item) => {
    const key = `${item.ecosystem}:${item.name}@${item.version}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

type OsvVuln = {
  id: string
  summary?: string
  aliases?: string[]
  severity?: { type: string; score: string }[]
  database_specific?: { severity?: string }
  affected?: { ranges?: { events?: { fixed?: string }[] }[] }[]
}

type OsvResponse = { results?: { vulns?: OsvVuln[] }[] }

async function queryOsv(packages: PackageRef[]) {
  const limited = packages.slice(0, 5_000)
  const findings: DependencyFinding[] = []
  const references: { item: PackageRef; vuln: OsvVuln }[] = []
  for (let index = 0; index < limited.length; index += 500) {
    const batch = limited.slice(index, index + 500)
    const { response } = await safeFetch("https://api.osv.dev/v1/querybatch", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "ocx-security" },
      body: JSON.stringify({
        queries: batch.map((item) => ({
          package: { name: item.name, ecosystem: item.ecosystem },
          version: item.version,
        })),
      }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new OcxError("osv-request", `OSV returned HTTP ${response.status}`, 1)
    const payload = (await response.json()) as OsvResponse
    payload.results?.forEach((result, resultIndex) => {
      const item = batch[resultIndex]
      if (!item) return
      for (const vuln of result.vulns ?? []) references.push({ item, vuln })
    })
  }
  const details = await fetchDetails([...new Set(references.map((reference) => reference.vuln.id))])
  for (const reference of references) {
    const detail = details.get(reference.vuln.id) ?? reference.vuln
    const fixed = [
      ...new Set(
        detail.affected?.flatMap((affected) =>
          affected.ranges?.flatMap((range) => range.events?.flatMap((event) => (event.fixed ? [event.fixed] : [])) ?? []) ?? [],
        ) ?? [],
      ),
    ]
    findings.push({
      package: reference.item.name,
      version: reference.item.version,
      ecosystem: reference.item.ecosystem,
      id: detail.id,
      aliases: detail.aliases ?? [],
      summary: detail.summary ?? "",
      severity: normalizeSeverity(detail.database_specific?.severity, detail.severity),
      fixed: fixed.length > 0 ? fixed : undefined,
    })
  }
  return findings
}

async function fetchDetails(ids: readonly string[]) {
  const result = new Map<string, OsvVuln>()
  for (let index = 0; index < ids.length; index += 5) {
    const batch = ids.slice(index, index + 5)
    const responses = await Promise.all(
      batch.map(async (id) => {
        const { response } = await safeFetch(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`, {
          headers: { "user-agent": "ocx-security" },
          signal: AbortSignal.timeout(15_000),
        })
        return response.ok ? ((await response.json()) as OsvVuln) : undefined
      }),
    )
    for (const detail of responses) if (detail?.id) result.set(detail.id, detail)
  }
  return result
}

function normalizeSeverity(database: string | undefined, severity: { type: string; score: string }[] | undefined) {
  const value = database?.toLowerCase()
  if (value === "critical") return "critical"
  if (value === "high") return "high"
  if (value === "moderate" || value === "medium") return "medium"
  if (value === "low") return "low"
  const vector = severity?.find((entry) => entry.type === "CVSS_V3")?.score ?? severity?.[0]?.score
  if (!vector) return "unknown"
  if (/\/C:H\/I:H\/A:H/.test(vector)) return "critical"
  if (/\/[CIA]:H/.test(vector)) return "high"
  if (/\/[CIA]:L/.test(vector)) return "low"
  return "unknown"
}
