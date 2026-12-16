import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { ensureDir, readTextIfExists, writeFileAtomic } from "@opencode/ocx/util/fs"
import type { OcxPaths } from "@opencode/ocx/paths"

export const PROTOCOL_VERSION = 1
export const DEFAULT_PORT = 47831
export const DEFAULT_PAIRING_TTL_SECONDS = 300
export const DEFAULT_DEVICE_TTL_DAYS = 90

export const ALL_SCOPES = [
  "projects",
  "sessions",
  "chat",
  "files",
  "diff",
  "approvals",
  "models",
  "commands",
  "terminal",
  "delete",
] as const
export type Scope = (typeof ALL_SCOPES)[number]
// Approval authority is opt-in: a paired phone must not be able to approve
// its own host tool requests under the default policy.
export const DEFAULT_SCOPES: Scope[] = ["projects", "sessions", "chat", "files", "diff", "models"]

/** Non-default scopes that materially raise a paired device's blast radius. */
export const SENSITIVE_SCOPES: Scope[] = ["approvals", "commands", "delete"]

export function sensitiveScopes(scopes: readonly Scope[]) {
  return SENSITIVE_SCOPES.filter((scope) => scopes.includes(scope))
}

export type RemoteMode = "private" | "tunnel"
export type ProxyMode = "private" | "tunnel" | "disabled"

export type TunnelConfig = {
  enabled: boolean
  route: string
  consentAt?: string
}

export type RemotePolicy = {
  scopes: Scope[]
  allowedProjects: string[]
  deviceTtlDays: number
  terminal: boolean
  /** "project" limits file APIs to project roots; "host" exposes every local disk explicitly. */
  filesystem: "project" | "host"
}

export type RemoteConfig = {
  schemaVersion: 1
  mode: ProxyMode
  host: string
  port: number
  pairingTtlSeconds: number
  pairingEnabled: boolean
  tunnel: TunnelConfig
  policy: RemotePolicy
  createdAt: string
  updatedAt: string
}

export type DeviceRecord = {
  id: string
  name: string
  platform: string
  publicKey: string
  scopes: Scope[]
  createdAt: string
  lastSeenAt?: string
  expiresAt: string
  revokedAt?: string
  appVersion?: string
  lastAddress?: string
}

export type RemoteRuntime = {
  pid: number
  port: number
  adminPort: number
  adminToken: string
  publicUrl?: string
  tunnelUrl?: string
  host: string
  mode: ProxyMode
  startedAt: string
  upstreamUrl: string
  upstreamVersion?: string
  serverFingerprint: string
}

export type PairingPending = {
  id: string
  codeHash: string
  pollTokenHash: string
  deviceName: string
  platform: string
  publicKey: string
  appVersion?: string
  address?: string
  createdAt: number
  expiresAt: number
  status: "pending" | "approved" | "rejected" | "expired"
  deviceID?: string
}

export type PairingOffer = {
  id: string
  code: string
  expiresAt: number
}

export type PublicIdentity = {
  name: string
  fingerprint: string
  publicKey: string
  version: string
  protocolVersion: number
}

export function remotePaths(paths: OcxPaths) {
  const state = path.join(paths.state, "remote")
  return {
    state,
    config: path.join(state, "config.json"),
    devices: path.join(state, "devices.json"),
    runtime: path.join(state, "runtime.json"),
    serverKey: path.join(state, "server-key.pem"),
    log: path.join(paths.log, "remote.jsonl"),
  }
}

export function defaultConfig(now = new Date()): RemoteConfig {
  const stamp = now.toISOString()
  return {
    schemaVersion: 1,
    mode: "private",
    host: "auto",
    port: DEFAULT_PORT,
    pairingTtlSeconds: DEFAULT_PAIRING_TTL_SECONDS,
    pairingEnabled: true,
    tunnel: {
      enabled: false,
      route: `ocx-${crypto.randomBytes(7).toString("hex")}`,
    },
    policy: {
      scopes: [...DEFAULT_SCOPES],
      allowedProjects: [],
      deviceTtlDays: DEFAULT_DEVICE_TTL_DAYS,
      terminal: false,
      filesystem: "project",
    },
    createdAt: stamp,
    updatedAt: stamp,
  }
}

export function configPath(paths: OcxPaths) {
  return remotePaths(paths).config
}

export async function readConfig(paths: OcxPaths): Promise<RemoteConfig> {
  const text = await readTextIfExists(configPath(paths))
  if (text === undefined) return defaultConfig()
  const parsed = JSON.parse(text) as Partial<RemoteConfig>
  const defaults = defaultConfig()
  return validateConfig(
    {
      ...defaults,
      ...parsed,
      tunnel: { ...defaults.tunnel, ...(parsed.tunnel ?? {}) },
      policy: { ...defaults.policy, ...(parsed.policy ?? {}) },
    },
    configPath(paths),
  )
}

export async function writeConfig(paths: OcxPaths, config: RemoteConfig) {
  const file = configPath(paths)
  ensureDir(path.dirname(file))
  await writeFileAtomic(file, JSON.stringify({ ...config, updatedAt: new Date().toISOString() }, null, 2) + "\n", 0o600)
  return file
}

export function validateConfig(value: RemoteConfig, file = "remote config"): RemoteConfig {
  if (value.schemaVersion !== 1) throw new Error(`${file}: unsupported schemaVersion`)
  if (!["private", "tunnel", "disabled"].includes(value.mode)) throw new Error(`${file}: invalid mode`)
  if (typeof value.host !== "string" || !value.host) throw new Error(`${file}: invalid host`)
  if (!Number.isInteger(value.port) || value.port < 1 || value.port > 65_535) throw new Error(`${file}: invalid port`)
  if (!Number.isInteger(value.pairingTtlSeconds) || value.pairingTtlSeconds < 60 || value.pairingTtlSeconds > 900) {
    throw new Error(`${file}: pairing TTL must be between 60 and 900 seconds`)
  }
  if (typeof value.pairingEnabled !== "boolean") throw new Error(`${file}: pairingEnabled must be boolean`)
  if (!value.tunnel || typeof value.tunnel.route !== "string" || !/^[a-z0-9-]{1,63}$/.test(value.tunnel.route)) {
    throw new Error(`${file}: invalid tunnel route`)
  }
  if (!value.policy || !Array.isArray(value.policy.scopes)) throw new Error(`${file}: invalid policy`)
  const scopes = value.policy.scopes.filter((scope): scope is Scope => (ALL_SCOPES as readonly string[]).includes(scope))
  if (scopes.length !== new Set(scopes).size) throw new Error(`${file}: duplicate scopes`)
  const allowed = Array.isArray(value.policy.allowedProjects)
    ? value.policy.allowedProjects.filter((project) => typeof project === "string" && project.length > 0)
    : []
  if (!Number.isInteger(value.policy.deviceTtlDays) || value.policy.deviceTtlDays < 1 || value.policy.deviceTtlDays > 3650) {
    throw new Error(`${file}: invalid device TTL`)
  }
  return {
    ...value,
    tunnel: {
      ...value.tunnel,
      enabled: Boolean(value.tunnel.enabled),
    },
    policy: {
      scopes,
      allowedProjects: [...new Set(allowed)],
      deviceTtlDays: value.policy.deviceTtlDays,
      terminal: Boolean(value.policy.terminal) && scopes.includes("terminal"),
      filesystem: value.policy.filesystem === "host" ? "host" : "project",
    },
  }
}

export async function updateConfig(paths: OcxPaths, update: (current: RemoteConfig) => RemoteConfig) {
  return writeConfig(paths, validateConfig(update(await readConfig(paths))))
}

export function deviceActive(device: DeviceRecord, now = Date.now()) {
  if (device.revokedAt) return false
  const expiresAt = Date.parse(device.expiresAt)
  return Number.isFinite(expiresAt) && expiresAt > now
}

export function readDevices(paths: OcxPaths): DeviceRecord[] {
  const file = remotePaths(paths).devices
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { devices?: DeviceRecord[] }
    if (!Array.isArray(parsed.devices)) return []
    return parsed.devices.filter((device) => {
      if (!device || typeof device.id !== "string") return false
      if (typeof device.publicKey !== "string" || typeof device.expiresAt !== "string") return false
      if (!Number.isFinite(Date.parse(device.expiresAt))) return false
      if (!Array.isArray(device.scopes)) return false
      return true
    })
  } catch {
    return []
  }
}

export function writeDevices(paths: OcxPaths, devices: DeviceRecord[]) {
  const file = remotePaths(paths).devices
  ensureDir(path.dirname(file))
  const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`
  fs.writeFileSync(temporary, JSON.stringify({ schemaVersion: 1, devices }, null, 2) + "\n", { mode: 0o600 })
  try {
    fs.renameSync(temporary, file)
    fs.chmodSync(file, 0o600)
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }) } catch {}
    throw error
  }
}

export function readRuntime(paths: OcxPaths): RemoteRuntime | undefined {
  try {
    const parsed = JSON.parse(fs.readFileSync(remotePaths(paths).runtime, "utf8")) as RemoteRuntime
    if (!parsed || !Number.isInteger(parsed.pid) || !Number.isInteger(parsed.port)) return undefined
    return parsed
  } catch {
    return undefined
  }
}

export function writeRuntime(paths: OcxPaths, runtime: RemoteRuntime) {
  const file = remotePaths(paths).runtime
  ensureDir(path.dirname(file))
  fs.writeFileSync(file, JSON.stringify(runtime, null, 2) + "\n", { mode: 0o600 })
  try {
    fs.chmodSync(file, 0o600)
  } catch {}
}

export function removeRuntime(paths: OcxPaths) {
  fs.rmSync(remotePaths(paths).runtime, { force: true })
}

export function pidAlive(pid: number) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export function logRemote(paths: OcxPaths, event: Record<string, unknown>) {
  try {
    ensureDir(path.dirname(remotePaths(paths).log))
    const record = {
      time: new Date().toISOString(),
      ...redactLog(event),
    }
    fs.appendFileSync(remotePaths(paths).log, JSON.stringify(record) + "\n", { mode: 0o600 })
    rotate(paths)
    try {
      fs.chmodSync(remotePaths(paths).log, 0o600)
    } catch {}
  } catch {}
}

export function readRemoteLog(paths: OcxPaths, limit = 50) {
  try {
    const text = fs.readFileSync(remotePaths(paths).log, "utf8").trim()
    if (!text) return []
    return text
      .split("\n")
      .slice(-limit)
      .map((line) => {
        try {
          return JSON.parse(line) as Record<string, unknown>
        } catch {
          return { time: new Date().toISOString(), event: "remote.log.unparseable" }
        }
      })
  } catch {
    return []
  }
}

function rotate(paths: OcxPaths) {
  const file = remotePaths(paths).log
  const stat = fs.statSync(file, { throwIfNoEntry: false })
  if (!stat || stat.size < 5 * 1024 * 1024) return
  fs.rmSync(`${file}.1`, { force: true })
  fs.renameSync(file, `${file}.1`)
}

function redactLog(value: Record<string, unknown>) {
  const text = JSON.stringify(value)
  return JSON.parse(
    text.replace(/("(?:code|token|pollToken|adminToken|signature|authorization|password)"\s*:\s*")[^"]*/gi, '$1[redacted]'),
  ) as Record<string, unknown>
}

export function serverIdentity(paths: OcxPaths) {
  const file = remotePaths(paths).serverKey
  ensureDir(path.dirname(file))
  let privateKey: crypto.KeyObject | undefined
  if (fs.existsSync(file)) {
    try {
      const existing = crypto.createPrivateKey(fs.readFileSync(file, "utf8"))
      if (existing.asymmetricKeyType === "ec") privateKey = existing
    } catch {}
  }
  if (!privateKey) {
    const pair = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" })
    privateKey = pair.privateKey
    fs.writeFileSync(file, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600 })
    try {
      fs.chmodSync(file, 0o600)
    } catch {}
  }
  const publicKey = crypto.createPublicKey(privateKey)
  const der = publicKey.export({ format: "der", type: "spki" })
  return {
    privateKey,
    publicKey,
    publicKeyBase64: der.toString("base64"),
    fingerprint: crypto.createHash("sha256").update(der).digest("base64url"),
  }
}

export function publicIdentity(paths: OcxPaths, version: string): PublicIdentity {
  const identity = serverIdentity(paths)
  return {
    name: os.hostname() || "OCX host",
    fingerprint: identity.fingerprint,
    publicKey: identity.publicKeyBase64,
    version,
    protocolVersion: PROTOCOL_VERSION,
  }
}

type InterfaceEntry = { address: string; family: string | number; internal: boolean }
type InterfaceMap = Record<string, InterfaceEntry[] | undefined>

const VIRTUAL_INTERFACE = /(?:vethernet|wsl|docker|vbox|vmware|hyper-v|virtualbox|br-|utun|tap\d|tun\d|zerotier)/i

/**
 * Candidate addresses for phone pairing. Tailscale/CGNAT wins, then private
 * LAN ranges, with a penalty for host-only virtual adapters that a phone on
 * the physical LAN cannot reach. Link-local is a last resort.
 */
export function detectPrivateAddresses(interfaces: InterfaceMap = os.networkInterfaces() as InterfaceMap) {
  const candidates: Array<{ address: string; interface: string; score: number }> = []
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.internal || (entry.family !== "IPv4" && entry.family !== 4)) continue
      const octets = entry.address.split(".").map(Number)
      if (octets.length !== 4 || octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) continue
      let score = 0
      if (octets[0] === 100 && octets[1]! >= 64 && octets[1]! <= 127) score = 100
      else if (octets[0] === 10) score = 60
      else if (octets[0] === 172 && octets[1]! >= 16 && octets[1]! <= 31) score = 60
      else if (octets[0] === 192 && octets[1] === 168) score = 60
      else if (octets[0] === 169 && octets[1] === 254) score = 10
      if (score === 0) continue
      if (VIRTUAL_INTERFACE.test(name)) score -= 40
      candidates.push({ address: entry.address, interface: name, score })
    }
  }
  return candidates.sort((a, b) => b.score - a.score || a.address.localeCompare(b.address))
}

export function detectPrivateAddress(interfaces: InterfaceMap = os.networkInterfaces() as InterfaceMap): string | undefined {
  return detectPrivateAddresses(interfaces)[0]?.address
}

export function isLoopbackURL(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase()
    return host === "127.0.0.1" || host === "::1" || host === "[::1]" || host === "localhost"
  } catch {
    return false
  }
}

export function normalizePairingCode(input: string) {
  return input.replace(/[^A-Z2-9]/gi, "").toUpperCase()
}

export function displayPairingCode(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`
}

export function hashSecret(value: string) {
  return crypto.createHash("sha256").update(value).digest("base64url")
}

export function safeEqualText(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}
