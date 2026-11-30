import fs from "node:fs"
import path from "node:path"

export class PathPolicyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "PathPolicyError"
  }
}

/** Resolve a path and prove that it remains under the canonical root. */
export function resolveWithinRoot(root: string, target: string): string {
  if (target.includes("\0")) throw new PathPolicyError("path contains a NUL byte")
  const canonicalRoot = realpath(root, "root")
  const candidate = path.resolve(canonicalRoot, target)
  const resolved = resolveExistingOrParent(candidate)
  const relative = path.relative(canonicalRoot, resolved)
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new PathPolicyError(`path escapes the authorized root: ${target}`)
  }
  return resolved
}

/** Reject UNC/device paths even when the resolved target is not a normal drive path. */
export function rejectWindowsDeviceOrUnc(target: string) {
  if (process.platform === "win32" && /^(?:\\\\|\/\/|\\.\\|[A-Za-z]:)/.test(target)) {
    if (/^(?:\\\\|\/\/)/.test(target)) throw new PathPolicyError(`UNC path is not allowed: ${target}`)
    if (/^\\\\[.?]\\/.test(target)) throw new PathPolicyError(`Windows device path is not allowed: ${target}`)
  }
}

function realpath(value: string, label: string) {
  try {
    return fs.realpathSync.native(value)
  } catch {
    throw new PathPolicyError(`cannot resolve ${label}: ${value}`)
  }
}

function resolveExistingOrParent(candidate: string): string {
  try {
    return fs.realpathSync.native(candidate)
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : ""
    if (code !== "ENOENT") throw new PathPolicyError(`cannot resolve path: ${candidate}`)
    const parent = path.dirname(candidate)
    const base = path.basename(candidate)
    if (!base || base === "." || base === "..") throw new PathPolicyError("invalid path component")
    return path.join(resolveExistingParent(parent), base)
  }
}

function resolveExistingParent(parent: string): string {
  try {
    return fs.realpathSync.native(parent)
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : ""
    if (code === "ENOENT") {
      const next = path.dirname(parent)
      if (next === parent) throw new PathPolicyError(`cannot resolve parent: ${parent}`)
      return path.join(resolveExistingParent(next), path.basename(parent))
    }
    throw new PathPolicyError(`cannot resolve parent: ${parent}`)
  }
}

/** Re-check immediately before an open. This shrinks, but cannot eliminate, TOCTOU. */
export function finalPathCheck(root: string, resolved: string) {
  const again = resolveWithinRoot(root, resolved)
  if (again !== resolved) throw new PathPolicyError("path changed during authorization")
  return again
}
