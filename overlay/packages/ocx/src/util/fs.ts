import fs from "node:fs"
import path from "node:path"
import { OcxError } from "./errors.js"

export function toPosix(value: string) {
  return value.replaceAll("\\", "/")
}

export function isInside(parent: string, child: string) {
  const root = path.resolve(parent)
  const target = path.resolve(child)
  const normalize = (value: string) => (process.platform === "win32" ? value.toLowerCase() : value)
  const a = normalize(root)
  const b = normalize(target)
  if (a === b) return true
  return b.startsWith(a.endsWith(path.sep) ? a : a + path.sep)
}

export function assertInside(parent: string, child: string, label = "path") {
  if (!isInside(parent, child)) {
    throw new OcxError("path-outside-root", `${label} is outside the allowed root: ${child}`, 2)
  }
  return path.resolve(child)
}

export function ensureDir(directory: string) {
  fs.mkdirSync(directory, { recursive: true })
  return directory
}

export function ensurePrivateDir(directory: string) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  try {
    fs.chmodSync(directory, 0o700)
  } catch {}
  return directory
}

// Shared temp roots are attacker-writable on multi-user POSIX hosts. Refuse a
// pre-created symlink or another user's directory before writing recordings or transcripts.
export function ensurePrivateTempDir(directory: string) {
  const uid = typeof process.getuid === "function" ? process.getuid() : undefined
  const check = () => {
    const stat = fs.lstatSync(directory)
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new OcxError("unsafe-temp", `refusing to use a non-directory temporary path: ${directory}`, 2)
    }
    if (uid !== undefined && stat.uid !== uid) {
      throw new OcxError("unsafe-temp", `refusing to use a temporary directory owned by another user: ${directory}`, 2)
    }
  }
  const existing = fs.lstatSync(directory, { throwIfNoEntry: false })
  if (existing) check()
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  check()
  try {
    fs.chmodSync(directory, 0o700)
  } catch {}
  return directory
}

export function chmodPrivate(file: string, mode = 0o600) {
  try {
    fs.chmodSync(file, mode)
  } catch {}
}

export async function readTextIfExists(file: string) {
  try {
    return await Bun.file(file).text()
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw cause
  }
}

export function sha256(value: string | Uint8Array) {
  const hasher = new Bun.CryptoHasher("sha256")
  hasher.update(value)
  return hasher.digest("hex")
}

export async function sha256File(file: string) {
  const hasher = new Bun.CryptoHasher("sha256")
  const stream = Bun.file(file).stream()
  for await (const chunk of stream) hasher.update(chunk)
  return hasher.digest("hex")
}

// Best-effort atomic write: write a sibling temp file with restrictive permissions, then rename.
// Windows can refuse to replace a locked target; fall back to a copy so the caller still gets
// complete content, and let the caller keep a backup when atomicity matters.
export async function writeFileAtomic(file: string, content: string | Uint8Array, mode = 0o600) {
  ensureDir(path.dirname(file))
  const temp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`
  await Bun.write(temp, content)
  try {
    fs.chmodSync(temp, mode)
  } catch {}
  try {
    fs.renameSync(temp, file)
  } catch {
    fs.copyFileSync(temp, file)
    fs.rmSync(temp, { force: true })
  }
  return file
}

export function backupFile(file: string, backupDir: string) {
  if (!fs.existsSync(file)) return undefined
  ensurePrivateDir(backupDir)
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const target = path.join(backupDir, `${path.basename(file)}.${stamp}.bak`)
  fs.copyFileSync(file, target)
  chmodPrivate(target)
  return target
}

export function safeRemove(target: string, allowedRoots: string[]) {
  const resolved = path.resolve(target)
  if (!allowedRoots.some((root) => isInside(root, resolved) && path.resolve(root) !== resolved)) {
    throw new OcxError("unsafe-remove", `refusing to remove a path outside OCX-owned roots: ${resolved}`, 2)
  }
  const stat = fs.lstatSync(resolved, { throwIfNoEntry: false })
  if (!stat) return false
  if (stat.isSymbolicLink()) {
    fs.unlinkSync(resolved)
    return true
  }
  fs.rmSync(resolved, { recursive: true, force: false })
  return true
}

export function fileSize(file: string) {
  try {
    return fs.statSync(file).size
  } catch {
    return 0
  }
}
