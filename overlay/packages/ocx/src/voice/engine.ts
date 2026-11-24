import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { ensureDir, ensurePrivateDir, ensurePrivateTempDir, sha256File } from "../util/fs.js"
import { run } from "../util/process.js"

export type WhisperEngineAsset = {
  readonly platform: string
  readonly version: string
  readonly url: string
  readonly sha256: string
  readonly size: number
  readonly archive: "zip" | "tar.gz"
  readonly binary: string
}

// Pinned whisper.cpp release assets. Hashes are GitHub release asset digests.
export const WHISPER_ENGINES: readonly WhisperEngineAsset[] = [
  {
    platform: "win32-x64",
    version: "v1.9.2",
    url: "https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.2/whisper-bin-x64.zip",
    sha256: "49dcc16de826f20bd53d44f947a1ae49dfa81f86cad67a64d80820cb192d674a",
    size: 8194445,
    archive: "zip",
    binary: "whisper-cli.exe",
  },
  {
    platform: "linux-x64",
    version: "v1.9.2",
    url: "https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.2/whisper-bin-ubuntu-x64.tar.gz",
    sha256: "46811a3ecf584307480a220b9ef5ff81b7b22dc41577cbc274ce3afc61f753b1",
    size: 9497583,
    archive: "tar.gz",
    binary: "whisper-cli",
  },
]

export function engineAsset(platform = `${process.platform}-${process.arch}`) {
  return WHISPER_ENGINES.find((asset) => asset.platform === platform)
}

export async function installWhisperEngine(
  paths: OcxPaths,
  onProgress?: (received: number, total: number) => void,
): Promise<{ path: string; version: string; downloaded: boolean; note?: string }> {
  const asset = engineAsset()
  if (!asset) {
    return {
      path: "",
      version: "",
      downloaded: false,
      note: `no pinned whisper.cpp CLI asset for ${process.platform}-${process.arch}; install whisper.cpp and set voice.enginePath`,
    }
  }
  const targetRoot = path.join(paths.models, `whisper.cpp-${asset.version}-${asset.platform}`)
  const existing = findBinary(targetRoot, asset.binary)
  if (existing) return { path: existing, version: asset.version, downloaded: false }

  ensurePrivateTempDir(paths.tmp)
  const archive = path.join(paths.tmp, `whisper-engine-${process.pid}-${crypto.randomBytes(8).toString("hex")}.${asset.archive}`)
  const staging = path.join(paths.models, `.whisper-staging-${process.pid}-${Date.now()}`)
  try {
    const response = await fetch(asset.url, {
      redirect: "follow",
      headers: { "user-agent": "ocx-voice" },
      signal: AbortSignal.timeout(10 * 60_000),
    })
    if (!response.ok) throw new OcxError("voice-engine-download", `engine download failed with HTTP ${response.status}`, 1)
    const host = new URL(response.url).hostname
    if (!/(?:^|\.)github(?:usercontent)?\.com$|^objects\.githubusercontent\.com$/.test(host)) {
      throw new OcxError("voice-engine-download", `engine download redirected to an unexpected host: ${host}`, 1)
    }
    const reader = response.body?.getReader()
    if (!reader) throw new OcxError("voice-engine-download", "engine response had no body", 1)
    const handle = fs.openSync(archive, "w", 0o600)
    const hasher = new Bun.CryptoHasher("sha256")
    let received = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        received += value.byteLength
        if (received > asset.size + 1024) throw new OcxError("voice-engine-download", "engine download exceeded the expected size", 1)
        hasher.update(value)
        fs.writeSync(handle, value)
        onProgress?.(received, asset.size)
      }
    } finally {
      fs.closeSync(handle)
    }
    if (hasher.digest("hex") !== asset.sha256) {
      throw new OcxError("voice-engine-hash", "downloaded whisper.cpp archive failed SHA-256 verification", 1)
    }
    const listing = await run("tar", ["-tf", archive], { timeoutMs: 60_000, maxOutputBytes: 4 * 1024 * 1024 })
    if (listing.code !== 0) throw new OcxError("voice-engine-extract", "could not list the whisper.cpp archive", 1)
    for (const entry of listing.stdout.split(/\r?\n/).filter(Boolean)) {
      validateArchiveEntry(entry)
    }
    const detailed = await run("tar", ["-tvf", archive], { timeoutMs: 60_000, maxOutputBytes: 4 * 1024 * 1024 })
    if (detailed.code !== 0) throw new OcxError("voice-engine-extract", "could not inspect the whisper.cpp archive", 1)
    for (const line of detailed.stdout.split(/\r?\n/).filter(Boolean)) {
      const type = line.trimStart()[0]
      if (type === "l" || type === "h") throw new OcxError("voice-engine-extract", "archive contains a link entry", 1)
    }
    ensurePrivateDir(staging)
    const extracted = await run("tar", ["-xf", archive, "-C", staging], { timeoutMs: 120_000 })
    if (extracted.code !== 0) throw new OcxError("voice-engine-extract", `archive extraction failed: ${extracted.stderr.slice(0, 500)}`, 1)
    rejectSymlinks(staging)
    const binary = findBinary(staging, asset.binary)
    if (!binary) throw new OcxError("voice-engine-extract", `archive did not contain ${asset.binary}`, 1)
    ensureDir(paths.models)
    fs.rmSync(targetRoot, { recursive: true, force: true })
    fs.renameSync(staging, targetRoot)
    const installed = findBinary(targetRoot, asset.binary)
    if (!installed) throw new OcxError("voice-engine-install", "engine binary disappeared after installation", 1)
    return { path: installed, version: asset.version, downloaded: true }
  } finally {
    fs.rmSync(archive, { force: true })
    fs.rmSync(staging, { recursive: true, force: true })
  }
}

function findBinary(root: string, name: string): string | undefined {
  if (!fs.existsSync(root)) return undefined
  const stack = [root]
  while (stack.length > 0) {
    const directory = stack.pop()
    if (!directory) break
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name)
      if (entry.isDirectory()) stack.push(absolute)
      else if (entry.isFile() && entry.name === name) return absolute
    }
  }
  return undefined
}

function validateArchiveEntry(entry: string) {
  const normalized = entry.replaceAll("\\", "/")
  if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) {
    throw new OcxError("voice-engine-extract", `archive contains an absolute path: ${entry}`, 1)
  }
  if (normalized.split("/").some((part) => part === "..")) {
    throw new OcxError("voice-engine-extract", `archive contains a traversal path: ${entry}`, 1)
  }
}

function rejectSymlinks(root: string) {
  const stack = [root]
  while (stack.length > 0) {
    const directory = stack.pop()
    if (!directory) break
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name)
      if (entry.isSymbolicLink()) throw new OcxError("voice-engine-extract", `archive contains a symlink: ${absolute}`, 1)
      if (entry.isDirectory()) stack.push(absolute)
    }
  }
}

export async function verifyEngineFile(file: string) {
  await sha256File(file)
  const result = await run(file, ["--version"], { timeoutMs: 20_000, maxOutputBytes: 64 * 1024 })
  return result.code === 0
}
