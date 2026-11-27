import fs from "node:fs"
import path from "node:path"
import { OcxError } from "../util/errors.js"
import { head, log, topLevel } from "../util/git.js"
import { run } from "../util/process.js"

export type UpstreamLock = {
  product: string
  ocxVersion: string
  upstream: {
    repository: string
    baselineRelease: string
    version: string
    commit: string
    commitDate?: string
    license?: string
    bunVersion?: string
  }
}

export function findUpstreamLock(start = process.cwd()) {
  let directory = path.resolve(start)
  while (true) {
    const candidate = path.join(directory, "upstream.lock")
    if (fs.existsSync(candidate)) return candidate
    const parent = path.dirname(directory)
    if (parent === directory) return undefined
    directory = parent
  }
}

export function readUpstreamLock(file: string): UpstreamLock {
  let parsed: unknown
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch (cause) {
    throw new OcxError("upstream-lock", `${file} is not valid JSON: ${cause instanceof Error ? cause.message : String(cause)}`, 2)
  }
  if (typeof parsed !== "object" || parsed === null) throw new OcxError("upstream-lock", `${file} is not an object`, 2)
  const lock = parsed as Partial<UpstreamLock>
  if (!lock.upstream?.commit || !/^[0-9a-f]{40}$/.test(lock.upstream.commit)) {
    throw new OcxError("upstream-lock", `${file} does not contain a full 40-character commit SHA`, 2)
  }
  if (typeof lock.upstream.repository !== "string" || !lock.upstream.repository || !lock.upstream.baselineRelease) {
    throw new OcxError("upstream-lock", `${file} is missing repository or baselineRelease`, 2)
  }
  if (!/^(?:https:\/\/|ssh:\/\/|git:\/\/|git@[A-Za-z0-9._-]+:)[^\s]+$/.test(lock.upstream.repository) || lock.upstream.repository.startsWith("-")) {
    throw new OcxError("upstream-lock", `${file} contains an unsupported repository URL`, 2)
  }
  return lock as UpstreamLock
}

export type UpstreamStatus = {
  lockFile: string
  repository: string
  baseline: string
  lockedCommit: string
  sourceRoot?: string
  currentCommit?: string
  currentDescribe?: string
  matches: boolean | null
  dirty: boolean
  notes: string[]
}

export async function upstreamSourceRoot(lockFile: string): Promise<string | undefined> {
  const pinned = path.join(path.dirname(lockFile), "upstream")
  if (fs.existsSync(path.join(pinned, ".git"))) return path.resolve(pinned)
  return topLevel(path.dirname(lockFile))
}

export async function upstreamStatus(start = process.cwd()): Promise<UpstreamStatus> {
  const lockFile = findUpstreamLock(start)
  if (!lockFile) {
    throw new OcxError("upstream-lock", "upstream.lock was not found in this directory or any parent", 3)
  }
  const lock = readUpstreamLock(lockFile)
  const root = await upstreamSourceRoot(lockFile)
  const notes: string[] = []
  if (!root) {
    return {
      lockFile,
      repository: lock.upstream.repository,
      baseline: lock.upstream.baselineRelease,
      lockedCommit: lock.upstream.commit,
      matches: null,
      dirty: false,
      notes: ["this installation is not a source checkout; commit comparison is unavailable"],
    }
  }
  const currentCommit = await head(root)
  const describe = await run("git", ["-C", root, "describe", "--tags", "--exact-match"], { timeoutMs: 10_000 })
  const dirty = (await run("git", ["-C", root, "status", "--porcelain"], { timeoutMs: 20_000 })).stdout.trim().length > 0
  if (!currentCommit) notes.push("could not read HEAD")
  return {
    lockFile,
    repository: lock.upstream.repository,
    baseline: lock.upstream.baselineRelease,
    lockedCommit: lock.upstream.commit,
    sourceRoot: root,
    currentCommit,
    currentDescribe: describe.code === 0 ? describe.stdout.trim() : undefined,
    matches: currentCommit ? currentCommit === lock.upstream.commit : null,
    dirty,
    notes,
  }
}

export type UpstreamCheck = {
  repository: string
  baseline: string
  latestTag?: string
  latestCommit?: string
  updateAvailable: boolean
  tags: string[]
  notes: string[]
}

export async function upstreamCheck(start = process.cwd(), limit = 10): Promise<UpstreamCheck> {
  const lockFile = findUpstreamLock(start)
  if (!lockFile) throw new OcxError("upstream-lock", "upstream.lock was not found", 3)
  const lock = readUpstreamLock(lockFile)
  const result = await run("git", ["ls-remote", "--tags", "--end-of-options", lock.upstream.repository], { timeoutMs: 30_000 })
  if (result.code !== 0) {
    throw new OcxError("upstream-check", `could not query ${lock.upstream.repository}: ${result.stderr.trim() || result.code}`, 1)
  }
  const tags = result.stdout
    .split("\n")
    .flatMap((line) => {
      const match = /^([0-9a-f]{40})\s+refs\/tags\/(v?\d+\.\d+\.\d+)$/.exec(line.trim())
      return match ? [{ tag: match[2], commit: match[1] }] : []
    })
    .toSorted((a, b) => compareVersions(a.tag, b.tag))
    .reverse()
  const latest = tags[0]
  return {
    repository: lock.upstream.repository,
    baseline: lock.upstream.baselineRelease,
    latestTag: latest?.tag,
    latestCommit: latest?.commit,
    updateAvailable: latest ? latest.tag.replace(/^v/, "") !== lock.upstream.version : false,
    tags: tags.slice(0, limit).map((item) => `${item.tag} ${item.commit.slice(0, 12)}`),
    notes: ["read-only check; nothing was fetched, merged, or modified"],
  }
}

export async function upstreamChangelog(start = process.cwd(), limit = 100) {
  const lockFile = findUpstreamLock(start)
  if (!lockFile) throw new OcxError("upstream-lock", "upstream.lock was not found", 3)
  const lock = readUpstreamLock(lockFile)
  const root = await upstreamSourceRoot(lockFile)
  if (!root) throw new OcxError("upstream-changelog", "not a source checkout", 3)
  return log(root, `${lock.upstream.commit}..HEAD`, limit)
}

function compareVersions(a: string, b: string) {
  const parse = (value: string) => value.replace(/^v/, "").split(".").map((part) => Number(part) || 0)
  const left = parse(a)
  const right = parse(b)
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}
