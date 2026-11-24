import fs from "node:fs"
import path from "node:path"
import { minimatch } from "minimatch"
import { resolvePaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { toPosix } from "../util/fs.js"

// The allowlist is deliberately not read from the scanned repository. A repository can
// change its own ignore file, so honoring it would let a pull request hide a leaked secret
// from CI. Entries live in a user-owned file instead.
export function secretAllowlistFile(env: NodeJS.ProcessEnv = process.env) {
  if (env.OCX_SECRET_ALLOWLIST) return path.resolve(env.OCX_SECRET_ALLOWLIST)
  return path.join(resolvePaths(env).config, "secret-allowlist")
}

export function loadSecretAllowlist(file = secretAllowlistFile()): string[] {
  if (!fs.existsSync(file)) return []
  const patterns = fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
  for (const pattern of patterns) {
    if (path.isAbsolute(pattern) || /^[A-Za-z]:/.test(pattern) || pattern.split("/").includes("..")) {
      throw new OcxError("secret-allowlist", `${file} contains an unsafe path: ${pattern}`, 2)
    }
  }
  return patterns
}

export function repoSecretAllowlist(root: string) {
  const file = path.join(root, ".ocxsecretignore")
  return fs.existsSync(file) ? file : undefined
}

export function allowlisted(file: string, patterns: readonly string[]) {
  const value = toPosix(file).replace(/^\.\//, "")
  return patterns.some((pattern) => minimatch(value, pattern, { dot: true }) || minimatch(value, `**/${pattern}`, { dot: true }))
}
