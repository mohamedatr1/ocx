import { OcxError } from "./errors.js"
import { run, type RunOptions } from "./process.js"

export type GitFile = { readonly path: string }

export async function git(root: string, args: readonly string[], options: RunOptions = {}) {
  return run("git", ["-C", root, ...args], { ...options, maxOutputBytes: options.maxOutputBytes ?? 16 * 1024 * 1024 })
}

export async function isGitRepo(root: string) {
  const result = await git(root, ["rev-parse", "--is-inside-work-tree"])
  return result.code === 0 && result.stdout.trim() === "true"
}

export async function topLevel(cwd: string) {
  const result = await git(cwd, ["rev-parse", "--show-toplevel"])
  if (result.code !== 0) return undefined
  return result.stdout.trim() || undefined
}

export function splitNull(value: string) {
  return value.split("\0").filter(Boolean)
}

export async function listFiles(root: string) {
  const result = await git(root, ["ls-files", "-z", "-co", "--exclude-standard"])
  if (result.code !== 0) throw new OcxError("git-ls-files", result.stderr.trim() || "git ls-files failed", 2)
  return splitNull(result.stdout)
}

export async function changedFiles(root: string, staged = false) {
  const diff = await git(root, [
    "diff",
    "--name-only",
    "--no-renames",
    "-z",
    "--diff-filter=ACMRD",
    "--no-renames",
    ...(staged ? ["--cached"] : ["HEAD"]),
  ])
  const files = diff.code === 0 ? splitNull(diff.stdout) : []
  if (!staged && diff.code !== 0) {
    const cached = await git(root, ["diff", "--name-only", "-z", "--cached", "--diff-filter=ACMRD", "--no-renames"])
    if (cached.code === 0) files.push(...splitNull(cached.stdout))
  }
  const untracked = await git(root, ["ls-files", "-z", "--others", "--exclude-standard"])
  if (untracked.code === 0 && !staged) files.push(...splitNull(untracked.stdout))
  return [...new Set(files)]
}

export async function trackedFiles(root: string) {
  const result = await git(root, ["ls-files", "-z"])
  if (result.code !== 0) return []
  return splitNull(result.stdout)
}

export async function stagedContent(root: string, file: string) {
  const result = await git(root, ["show", `:${file}`], { maxOutputBytes: 4 * 1024 * 1024 })
  if (result.code !== 0) return undefined
  return result.stdout
}

export async function head(root: string) {
  const result = await git(root, ["rev-parse", "HEAD"])
  return result.code === 0 ? result.stdout.trim() : undefined
}

export async function remoteUrl(root: string) {
  const result = await git(root, ["remote", "get-url", "origin"])
  return result.code === 0 ? result.stdout.trim() : undefined
}

export async function tags(root: string) {
  const result = await git(root, ["tag", "--list", "--sort=-v:refname"])
  if (result.code !== 0) return []
  return result.stdout.split("\n").map((line) => line.trim()).filter(Boolean)
}

export async function log(root: string, range: string, limit = 50) {
  const result = await git(root, ["log", `--max-count=${limit}`, "--pretty=format:%h %ad %s", "--date=short", range])
  if (result.code !== 0) return []
  return result.stdout.split("\n").filter(Boolean)
}
