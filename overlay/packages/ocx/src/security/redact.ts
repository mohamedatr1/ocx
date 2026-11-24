import { sha256 } from "../util/fs.js"
import { findRuleMatches, SECRET_RULES } from "./rules.js"

const MAX_DEPTH = 8

export function fingerprint(value: string) {
  return sha256(value).slice(0, 16)
}

// Replace every detected secret with a rule tag. Never keep a prefix or suffix of the value.
export function redact(text: string): string {
  const matches = findRuleMatches(text, SECRET_RULES).toSorted((a, b) => a.index - b.index)
  let result = ""
  let cursor = 0
  for (const match of matches) {
    if (match.index < cursor) continue
    result += text.slice(cursor, match.index) + `[REDACTED:${match.rule.id}]`
    cursor = match.index + match.value.length
  }
  return result + text.slice(cursor)
}

// Redact string leaves while preserving object structure, so JSON output stays valid.
export function redactDeep(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[TRUNCATED]"
  if (typeof value === "string") return redact(value)
  if (value === null || typeof value !== "object") return value
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, depth + 1))
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactDeep(item, depth + 1)]))
}
