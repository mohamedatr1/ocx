import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import type { OcxPaths } from "../paths.js"
import type { OcxConfig } from "../config.js"
import { OCX_UPDATE_ENDPOINT, OCX_VERSION } from "../version.js"
import { OcxError } from "../util/errors.js"
import { ensureDir, sha256File } from "../util/fs.js"
import { run } from "../util/process.js"

export type UpdateArtifact = {
  readonly platform: string
  readonly url: string
  readonly sha256: string
  readonly size: number
  readonly file: string
}

export type UpdateManifest = {
  readonly format: "ocx-update-manifest"
  readonly version: 1
  readonly versionName: string
  readonly channel: string
  readonly artifacts: UpdateArtifact[]
  readonly signature?: string
  readonly signatureVerified?: boolean
}

export type UpdateCheck = {
  readonly endpoint: string
  readonly current: string
  readonly latest: string
  readonly updateAvailable: boolean
  readonly channel: string
  readonly artifact?: UpdateArtifact
  readonly signatureVerified: boolean
  readonly notes: string[]
}

export function updateEndpoint(config: OcxConfig) {
  return config.update.endpoint || OCX_UPDATE_ENDPOINT
}

// Project release key (docs/release-signing-key.pub). It verifies the official
// OCX channel only; a custom endpoint must set OCX_UPDATE_PUBLIC_KEY explicitly.
const DEFAULT_UPDATE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAfGeq/BDLVmVUeXUgMt0MuJIBiOkfpsSY4cgX/Ce8Pns=
-----END PUBLIC KEY-----`

const GITHUB_REDIRECT_HOSTS: Record<string, true> = {
  "github.com": true,
  "objects.githubusercontent.com": true,
  "release-assets.githubusercontent.com": true,
  "raw.githubusercontent.com": true,
}

/**
 * GitHub release downloads redirect to a CDN. Follow those redirects for
 * github.com URLs only, and require every hop to remain on an HTTPS GitHub
 * host. Self-hosted channels must serve the final URL directly.
 */
async function fetchUpdateURL(url: string, init: RequestInit, label: string): Promise<Response> {
  let current = new URL(url)
  const allowGithub = current.hostname === "github.com"
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(current, { ...init, redirect: "manual" })
    if (response.status < 300 || response.status >= 400) return response
    if (!allowGithub) {
      throw new OcxError("update-redirect", `${label} redirected; point the configured URL at the final HTTPS location`, 1)
    }
    const location = response.headers.get("location")
    if (!location) throw new OcxError("update-redirect", `${label} redirected without a location`, 1)
    const next = new URL(location, current)
    if (next.protocol !== "https:" || !GITHUB_REDIRECT_HOSTS[next.hostname]) {
      throw new OcxError("update-redirect", `${label} redirected to an untrusted host`, 1)
    }
    current = next
  }
  throw new OcxError("update-redirect", `${label} exceeded the redirect limit`, 1)
}

export async function fetchManifest(endpoint: string, options: { publicKey?: string } = {}): Promise<UpdateManifest> {
  const url = parseEndpoint(endpoint)
  const response = await fetchUpdateURL(
    url,
    {
      headers: { "user-agent": "ocx-update", accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    },
    "update manifest",
  )
  if (!response.ok) throw new OcxError("update-manifest", `update manifest request failed with HTTP ${response.status}`, 1)
  const contentLength = Number(response.headers.get("content-length") ?? 0)
  if (contentLength > 262_144) throw new OcxError("update-manifest", "update manifest is too large", 1)
  const text = await response.text()
  if (text.length > 262_144) throw new OcxError("update-manifest", "update manifest is too large", 1)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new OcxError("update-manifest", "update manifest is not valid JSON", 1)
  }
  const manifest = validateManifest(raw)
  return { ...manifest, signatureVerified: verifySignature(manifest, options.publicKey) }
}

function parseEndpoint(endpoint: string) {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    throw new OcxError("update-endpoint", "update endpoint is not a valid URL", 2)
  }
  if (url.protocol !== "https:") throw new OcxError("update-endpoint", "update endpoint must use HTTPS", 2)
  if (url.username || url.password) throw new OcxError("update-endpoint", "update endpoint must not contain credentials", 2)
  if (url.hash) throw new OcxError("update-endpoint", "update endpoint must not contain a fragment", 2)
  return url.toString()
}

export function validateManifest(raw: unknown): UpdateManifest {
  if (typeof raw !== "object" || raw === null) throw new OcxError("update-manifest", "update manifest must be an object", 1)
  const value = raw as Record<string, unknown>
  if (value.format !== "ocx-update-manifest" || value.version !== 1) {
    throw new OcxError("update-manifest", "unsupported update manifest format", 1)
  }
  if (typeof value.versionName !== "string" || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value.versionName)) {
    throw new OcxError("update-manifest", "update manifest version is not a strict semantic version", 1)
  }
  if (typeof value.channel !== "string" || !value.channel) throw new OcxError("update-manifest", "update manifest channel is missing", 1)
  if (!Array.isArray(value.artifacts) || value.artifacts.length === 0) {
    throw new OcxError("update-manifest", "update manifest has no artifacts", 1)
  }
  const artifacts = value.artifacts.map((item) => {
    if (typeof item !== "object" || item === null) throw new OcxError("update-manifest", "artifact is not an object", 1)
    const artifact = item as Record<string, unknown>
    if (typeof artifact.platform !== "string" || !/^[a-z0-9]+-[a-z0-9]+$/.test(artifact.platform)) {
      throw new OcxError("update-manifest", "artifact platform is invalid", 1)
    }
    if (typeof artifact.url !== "string") throw new OcxError("update-manifest", "artifact URL is missing", 1)
    const url = parseEndpoint(artifact.url)
    if (typeof artifact.sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(artifact.sha256)) {
      throw new OcxError("update-manifest", "artifact SHA-256 is invalid", 1)
    }
    if (typeof artifact.size !== "number" || artifact.size <= 0 || artifact.size > 512 * 1024 * 1024) {
      throw new OcxError("update-manifest", "artifact size is invalid", 1)
    }
    const file = typeof artifact.file === "string" ? artifact.file : path.basename(new URL(url).pathname)
    if (file === "." || file === ".." || !/^[A-Za-z0-9._-]+$/.test(file)) {
      throw new OcxError("update-manifest", "artifact file name is unsafe", 1)
    }
    return { platform: artifact.platform, url, sha256: artifact.sha256.toLowerCase(), size: artifact.size, file }
  })
  return {
    format: "ocx-update-manifest",
    version: 1,
    versionName: value.versionName,
    channel: value.channel,
    artifacts,
    signature: typeof value.signature === "string" ? value.signature : undefined,
  }
}

function verifySignature(manifest: UpdateManifest, publicKey?: string) {
  if (!manifest.signature) {
    if (publicKey) throw new OcxError("update-signature", "update manifest has no signature but a verification key is configured", 1)
    return false
  }
  if (!publicKey) throw new OcxError("update-signature", "update manifest is signed but no OCX_UPDATE_PUBLIC_KEY is configured", 1)
  const payload = { ...manifest, signature: undefined }
  const ok = crypto.verify(null, Buffer.from(JSON.stringify(payload)), publicKey, Buffer.from(manifest.signature, "base64"))
  if (!ok) throw new OcxError("update-signature", "update manifest signature verification failed", 1)
  return true
}

export async function checkUpdate(options: { paths: OcxPaths; config: OcxConfig; publicKey?: string }): Promise<UpdateCheck> {
  const endpoint = updateEndpoint(options.config)
  if (!endpoint) {
    throw new OcxError(
      "update-channel",
      "no official OCX update channel is configured in this build. Set update.endpoint to a trusted HTTPS manifest URL for a self-hosted channel.",
      3,
    )
  }
  const publicKey =
    options.publicKey ??
    process.env.OCX_UPDATE_PUBLIC_KEY ??
    (endpoint === OCX_UPDATE_ENDPOINT ? DEFAULT_UPDATE_PUBLIC_KEY : undefined)
  const manifest = await fetchManifest(endpoint, { publicKey })
  if (options.config.update.requireSignature && !manifest.signatureVerified) {
    throw new OcxError(
      "update-signature",
      "update manifest is not signed; set update.requireSignature=false only for a channel you trust with another integrity mechanism",
      1,
    )
  }
  if (manifest.channel !== options.config.update.channel) {
    throw new OcxError(
      "update-channel",
      `update manifest is for channel ${manifest.channel}, but update.channel is ${options.config.update.channel}`,
      2,
    )
  }
  const platform = `${process.platform}-${process.arch}`
  const artifact = manifest.artifacts.find((item) => item.platform === platform)
  const notes: string[] = []
  if (!artifact) notes.push(`no artifact published for ${platform}`)
  if (!manifest.signatureVerified) notes.push("manifest is not signed; HTTPS and SHA-256 are the only integrity checks")
  if (artifact && new URL(artifact.url).hostname !== new URL(endpoint).hostname) {
    throw new OcxError("update-artifact", "artifact host does not match the update endpoint host", 1)
  }
  return {
    endpoint,
    current: OCX_VERSION,
    latest: manifest.versionName,
    updateAvailable: compareVersions(manifest.versionName, OCX_VERSION) > 0,
    channel: manifest.channel,
    artifact,
    signatureVerified: manifest.signatureVerified ?? false,
    notes,
  }
}

export async function stageUpdate(options: { paths: OcxPaths; config: OcxConfig; publicKey?: string }) {
  const check = await checkUpdate(options)
  if (!check.updateAvailable) throw new OcxError("update-current", `OCX ${check.current} is already up to date`, 0)
  const artifact = check.artifact
  if (!artifact) throw new OcxError("update-artifact", `no artifact published for ${process.platform}-${process.arch}`, 3)
  const directory = path.join(options.paths.cache, "updates", check.latest)
  ensureDir(directory)
  const target = path.join(directory, artifact.file)
  if (fs.existsSync(target) && (await sha256File(target)) === artifact.sha256) return { check, staged: target }
  const response = await fetchUpdateURL(
    artifact.url,
    { headers: { "user-agent": "ocx-update" }, signal: AbortSignal.timeout(30 * 60_000) },
    "artifact download",
  )
  if (!response.ok) throw new OcxError("update-download", `artifact download failed with HTTP ${response.status}`, 1)
  const reader = response.body?.getReader()
  if (!reader) throw new OcxError("update-download", "artifact download response had no body", 1)
  const temp = `${target}.${process.pid}.tmp`
  const handle = fs.openSync(temp, "w", 0o600)
  const hasher = new Bun.CryptoHasher("sha256")
  let received = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.byteLength
      if (received > artifact.size) throw new OcxError("update-download", `artifact exceeded the declared size of ${artifact.size}`, 1)
      hasher.update(value)
      fs.writeSync(handle, value)
    }
  } catch (cause) {
    fs.closeSync(handle)
    fs.rmSync(temp, { force: true })
    throw cause
  }
  fs.closeSync(handle)
  if (received !== artifact.size) {
    fs.rmSync(temp, { force: true })
    throw new OcxError("update-download", `artifact size ${received} does not match ${artifact.size}`, 1)
  }
  const hash = hasher.digest("hex")
  if (hash !== artifact.sha256) {
    fs.rmSync(temp, { force: true })
    throw new OcxError("update-download", "artifact SHA-256 verification failed", 1)
  }
  verifyMagic(fs.readFileSync(temp).subarray(0, 4))
  fs.renameSync(temp, target)
  try {
    fs.chmodSync(target, 0o755)
  } catch {}
  return { check, staged: target }
}

function verifyMagic(data: Uint8Array) {
  const magic = Buffer.from(data.subarray(0, 4)).toString("hex")
  const text = Buffer.from(data.subarray(0, 4)).toString("ascii")
  const ok = text.startsWith("MZ") || magic === "7f454c46" || ["feedface", "feedfacf", "cafebabe", "cffaedfe"].includes(magic)
  if (!ok) throw new OcxError("update-artifact", "downloaded artifact does not look like a native executable", 1)
}

export async function activateUpdate(options: { paths: OcxPaths; staged: string; executable?: string; version: string; sha256?: string }) {
  const executable = options.executable ?? process.execPath
  if (/(?:^|[\\/])bun(?:\.exe)?$/i.test(executable)) {
    throw new OcxError("update-activate", "this is a development Bun process, not a standalone OCX installation", 3)
  }
  const backup = `${executable}.previous`
  if (process.platform === "win32") {
    const next = `${executable}.new`
    fs.copyFileSync(options.staged, next)
    schedulePowerShell(
      [
        `$Target = ${psLiteral(executable)}`,
        `$Staged = ${psLiteral(next)}`,
        `$Backup = ${psLiteral(backup)}`,
        `$ExpectedSha = ${options.sha256 ? psLiteral(options.sha256.toLowerCase()) : "$null"}`,
        `$ProcessId = ${process.pid}`,
        "Start-Sleep -Seconds 2",
        "Wait-Process -Id $ProcessId -Timeout 60 -ErrorAction SilentlyContinue",
        "if ($ExpectedSha) {",
        "  $actual = (Get-FileHash -LiteralPath $Staged -Algorithm SHA256).Hash.ToLowerInvariant()",
        "  if ($actual -ne $ExpectedSha) { 'hash-mismatch' | Set-Content -LiteralPath \"$Target.update-result\"; exit 1 }",
        "}",
        "Copy-Item -LiteralPath $Target -Destination $Backup -Force",
        "Move-Item -LiteralPath $Staged -Destination $Target -Force",
        "'ok' | Set-Content -LiteralPath \"$Target.update-result\"",
      ].join("\n"),
    )
    return { method: "scheduled-windows-swap", backup, staged: next, version: options.version, resultFile: `${executable}.update-result` }
  }
  const next = `${executable}.new`
  fs.copyFileSync(options.staged, next)
  fs.chmodSync(next, 0o755)
  const handle = fs.openSync(next, "r")
  try {
    fs.fsyncSync(handle)
  } finally {
    fs.closeSync(handle)
  }
  fs.renameSync(executable, backup)
  try {
    fs.renameSync(next, executable)
    if (!(await verifyActivatedExecutable(executable, options.version))) {
      fs.renameSync(backup, executable)
      throw new OcxError("update-activate", "the activated executable failed its verification run; rolled back", 1)
    }
  } catch (cause) {
    if (fs.existsSync(backup) && !fs.existsSync(executable)) fs.renameSync(backup, executable)
    fs.rmSync(next, { force: true })
    throw new OcxError("update-activate", `activation failed and was rolled back: ${cause instanceof Error ? cause.message : String(cause)}`, 1)
  }
  return { method: "renamed-unix", backup, staged: options.staged, version: options.version }
}

export async function rollbackUpdate(options: { executable?: string }) {
  const executable = options.executable ?? process.execPath
  const backup = `${executable}.previous`
  if (!fs.existsSync(backup)) throw new OcxError("update-rollback", "no previous OCX executable is available", 3)
  if (process.platform === "win32") {
    schedulePowerShell(
      [
        `$Target = ${psLiteral(executable)}`,
        `$Backup = ${psLiteral(backup)}`,
        `$ProcessId = ${process.pid}`,
        "Start-Sleep -Seconds 2",
        "Wait-Process -Id $ProcessId -Timeout 60 -ErrorAction SilentlyContinue",
        "Copy-Item -LiteralPath $Backup -Destination $Target -Force",
      ].join("\n"),
    )
    return { method: "scheduled-windows-rollback" }
  }
  fs.renameSync(backup, executable)
  fs.chmodSync(executable, 0o755)
  return { method: "restored" }
}

export function compareVersions(a: string, b: string) {
  const parse = (value: string) => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(value.trim())
    if (!match) throw new Error(`invalid semantic version: ${value}`)
    return {
      core: [Number(match[1]), Number(match[2]), Number(match[3])] as const,
      prerelease: match[4]?.split(".") ?? [],
    }
  }
  const left = parse(a)
  const right = parse(b)
  for (let index = 0; index < 3; index++) {
    const diff = left.core[index]! - right.core[index]!
    if (diff !== 0) return diff
  }
  // A release outranks a pre-release with the same core. Pre-release
  // identifiers compare numerically when both are numeric, otherwise
  // lexically, matching Semantic Versioning 2.0.0.
  if (left.prerelease.length === 0 && right.prerelease.length === 0) return 0
  if (left.prerelease.length === 0) return 1
  if (right.prerelease.length === 0) return -1
  for (let index = 0; index < Math.max(left.prerelease.length, right.prerelease.length); index++) {
    const x = left.prerelease[index]
    const y = right.prerelease[index]
    if (x === undefined) return -1
    if (y === undefined) return 1
    const nx = /^\d+$/.test(x) ? Number(x) : undefined
    const ny = /^\d+$/.test(y) ? Number(y) : undefined
    if (nx !== undefined && ny !== undefined) {
      if (nx !== ny) return nx < ny ? -1 : 1
    } else if (nx !== undefined) return -1
    else if (ny !== undefined) return 1
    else if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

export async function verifyActivatedExecutable(file: string, version?: string) {
  const result = await run(file, ["version", "--json"], { timeoutMs: 20_000, maxOutputBytes: 256 * 1024 })
  if (result.code !== 0) return false
  if (!version) return true
  try {
    const parsed = JSON.parse(result.stdout) as { ocx?: string }
    return parsed.ocx === version
  } catch {
    return false
  }
}

// Windows cannot replace a running executable. Start the swap through WMI so it is not a
// child of this process and survives after the CLI exits.
function schedulePowerShell(script: string) {
  const encodedScript = Buffer.from(script, "utf16le").toString("base64")
  const commandLine = `powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${encodedScript}`
  const command = `Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ${psLiteral(commandLine)} } | Out-Null`
  const encoded = Buffer.from(command, "utf16le").toString("base64")
  return Bun.spawn({
    cmd: ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded],
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
  })
}

function psLiteral(value: string) {
  if (value.includes("\n") || value.includes("\r")) throw new OcxError("update-activate", "path contains a newline", 1)
  return `'${value.replaceAll("'", "''")}'`
}
