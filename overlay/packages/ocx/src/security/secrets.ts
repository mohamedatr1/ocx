import fs from "node:fs"
import path from "node:path"
import { OcxError } from "../util/errors.js"
import { fileSize, sha256 } from "../util/fs.js"
import { fingerprint, redact } from "./redact.js"
import { findRuleMatches, SECRET_RULES, type SecretRule, type SecretSeverity } from "./rules.js"
import { allowlisted, loadSecretAllowlist } from "./allowlist.js"

export const MAX_SCAN_BYTES = 2 * 1024 * 1024
export const MAX_SCAN_FILES = 50_000

export type SecretFinding = {
  readonly rule: string
  readonly description: string
  readonly severity: SecretSeverity
  readonly file: string
  readonly line: number
  readonly column: number
  readonly fingerprint: string
}

export type ScanResult = {
  readonly findings: SecretFinding[]
  readonly scanned: number
  readonly skipped: number
  readonly allowlisted: number
  readonly errors: { file: string; message: string }[]
}

function isBinary(buffer: Uint8Array) {
  const sample = buffer.subarray(0, Math.min(buffer.length, 8_192))
  return sample.includes(0)
}

function lineColumn(text: string, index: number) {
  const before = text.slice(0, index)
  const lines = before.split("\n")
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 }
}

export function scanText(text: string, file: string, rules: readonly SecretRule[] = SECRET_RULES) {
  const findings: SecretFinding[] = []
  const seen = new Set<string>()
  for (const { rule, value, index } of findRuleMatches(text, rules)) {
    const position = lineColumn(text, index)
    const key = `${position.line}:${position.column}:${fingerprint(value)}`
    if (seen.has(key)) continue
    seen.add(key)
    findings.push({
      rule: rule.id,
      description: rule.description,
      severity: rule.severity,
      file,
      line: position.line,
      column: position.column,
      fingerprint: fingerprint(value),
    })
  }
  return findings
}

export function scanBuffer(buffer: Uint8Array, file: string, rules: readonly SecretRule[] = SECRET_RULES) {
  if (isBinary(buffer)) return { findings: [], skipped: true as const }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(buffer)
  return { findings: scanText(text, file, rules), skipped: false as const }
}

export function scanFile(file: string, displayPath = file, rules: readonly SecretRule[] = SECRET_RULES) {
  const size = fileSize(file)
  if (size > MAX_SCAN_BYTES) return { findings: [], skipped: true as const, reason: "too-large" as const }
  const buffer = fs.readFileSync(file)
  if (isBinary(buffer)) return { findings: [], skipped: true as const, reason: "binary" as const }
  return { findings: scanText(buffer.toString("utf8"), displayPath, rules), skipped: false as const }
}

export function scanFiles(
  root: string,
  files: readonly string[],
  options: { readonly content?: (file: string) => string | undefined; readonly displayPrefix?: string; readonly allowlist?: readonly string[] } = {},
): ScanResult {
  const findings: SecretFinding[] = []
  const errors: { file: string; message: string }[] = []
  const allowlist = options.allowlist ?? loadSecretAllowlist()
  let scanned = 0
  let skipped = 0
  let allowlistedFiles = 0
  for (const file of files) {
    if (allowlisted(file, allowlist)) {
      skipped++
      allowlistedFiles++
      continue
    }
    const absolute = path.resolve(root, file)
    try {
      if (options.content) {
        const text = options.content(file)
        if (text === undefined) {
          skipped++
          continue
        }
        findings.push(...scanText(text, `${options.displayPrefix ?? ""}${file}`))
        scanned++
        continue
      }
      const entry = fs.lstatSync(absolute)
      if (entry.isSymbolicLink() || !entry.isFile()) {
        skipped++
        continue
      }
      const result = scanFile(absolute, `${options.displayPrefix ?? ""}${file}`)
      if (result.skipped) skipped++
      else {
        findings.push(...result.findings)
        scanned++
      }
    } catch (cause) {
      errors.push({ file, message: cause instanceof Error ? cause.message : String(cause) })
    }
  }
  return { findings, scanned, skipped, allowlisted: allowlistedFiles, errors }
}

export function assertNoSecrets(text: string, label: string) {
  const findings = scanText(text, label)
  if (findings.length > 0) {
    throw new OcxError(
      "secret-detected",
      `${label} contains a value that looks like a secret (${findings.map((f) => f.rule).join(", ")}). Refusing to store it.`,
      2,
    )
  }
  return text
}

export function hashForReport(value: string) {
  return sha256(value).slice(0, 32)
}

export { redact }
