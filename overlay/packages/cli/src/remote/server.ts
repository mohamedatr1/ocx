import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { Server } from "bun"
import { isInside } from "@opencode/ocx/util/fs"
import { isSensitivePath } from "@opencode/ocx/index/ignore"
import type { OcxPaths } from "@opencode/ocx/paths"
import { OCX_VERSION } from "@opencode/ocx/version"
import {
  checkSignedEnvelope,
  createPairingCode,
  devicePublicKey,
  NonceCache,
  pairingProof,
  parseSignedHeaders,
  signServerValue,
  verifyRequestSignature,
} from "./auth"
import {
  displayPairingCode,
  hashSecret,
  logRemote,
  normalizePairingCode,
  publicIdentity,
  deviceActive,
  readConfig,
  readDevices,
  remotePaths,
  safeEqualText,
  serverIdentity,
  writeDevices,
  type DeviceRecord,
  type PairingPending,
  type RemoteConfig,
  type PublicIdentity,
  type RemoteRuntime,
  type Scope,
} from "./store"
import { capabilitiesForScopes, requiredCapabilities } from "./capabilities"
import { UpstreamError, type Upstream } from "./upstream"
import { RemoteUpstreamApi } from "./upstream-api"

// OpenCode rebuilds the provider catalog on every request. The phone only
// needs a small projection, so cache that projection briefly per project.
const MAX_CATALOG_CACHE = 64
const catalogCache = new Map<string, { agentsAt: number; agents: unknown[]; modelsAt: number; models: unknown[] }>()
const CATALOG_TTL_MS = 60_000

const MAX_BODY = 2 * 1024 * 1024
const MAX_STREAMS_PER_DEVICE = 4
const MAX_PENDING_PAIRINGS = 16
const MAX_SSE_BUFFER = 1024 * 1024
const MAX_FILE = 2 * 1024 * 1024
const MAX_PAIR_BODY = 64 * 1024
const RATE_WINDOW = 60_000

// Remote command templates can execute host shell interpolation upstream.
// This is an explicit, non-default capability: `commands` is absent from the
// default device scopes and must be granted by the host policy and paired
// device. The command route is never authorized by `chat` alone.
export const REMOTE_COMMAND_EXECUTION = "explicit" as const

/** Approval-bearing events must not leak to devices without the approvals scope. */
export function eventNeedsApprovals(type: unknown) {
  return typeof type === "string" && /^(?:permission|form|approval)\./.test(type)
}

type Json = Record<string, unknown>
type PublicProject = {
  id: string
  canonical: string
  name?: string
  vcs?: string
  time?: Json
}
type PublicSession = {
  id: string
  projectID: string
  title?: string
  location: { directory: string }
  time: Json
  agent?: string
  model?: Json
  parentID?: string
  outcome?: string
  cost?: number
  tokens?: Json
  [key: string]: unknown
}
type PendingPairing = PairingPending & {
  pollToken: string
  code: string
}
type PairingOffer = {
  id: string
  code: string
  codeHash: string
  expiresAt: number
  used: boolean
}

export type CompanionOptions = {
  paths: OcxPaths
  config: RemoteConfig
  upstream: Upstream
  host: string
  port: number
  publicUrl: string
  tunnelUrl?: string
  onShutdown?: () => void
}

export type Companion = {
  runtime: RemoteRuntime
  server: Server<undefined>
  admin: Server<undefined>
  state: CompanionState
  stop: () => void
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = "error",
  ) {
    super(message)
  }
}

export class RateLimiter {
  private hits = new Map<string, number[]>()
  private static readonly MAX_KEYS = 10_000

  constructor(
    private readonly limit: number,
    private readonly windowMs = RATE_WINDOW,
  ) {}

  check(key: string, now = Date.now()) {
    const values = (this.hits.get(key) ?? []).filter((time) => now - time < this.windowMs)
    if (values.length >= this.limit) {
      this.hits.set(key, values)
      return false
    }
    values.push(now)
    this.hits.set(key, values)
    if (this.hits.size > RateLimiter.MAX_KEYS) this.prune(now)
    return true
  }

  private prune(now: number) {
    // Drop idle keys first so a distributed burst cannot wipe active counters.
    for (const [key, values] of this.hits) {
      const last = values[values.length - 1]
      if (last === undefined || now - last >= this.windowMs) this.hits.delete(key)
    }
    while (this.hits.size > RateLimiter.MAX_KEYS) {
      const oldest = this.hits.keys().next().value
      if (oldest === undefined) break
      this.hits.delete(oldest)
    }
  }
}


export type CompanionState = {
  paths: OcxPaths
  config: RemoteConfig
  upstream: Upstream
  api: RemoteUpstreamApi
  identity: PublicIdentity
  devices: DeviceRecord[]
  offers: Map<string, PairingOffer>
  pending: Map<string, PendingPairing>
  nonces: NonceCache
  streams: Map<string, Set<() => void>>
  publicUrl: string
  tunnelUrl?: string
  startedAt: string
  adminToken: string
  stopped: boolean
  projectsCache?: { at: number; data: PublicProject[] }
}

export function createCompanion(options: CompanionOptions): Companion {
  const { paths, config, upstream, host, port, publicUrl, tunnelUrl } = options
  const identity = publicIdentity(paths, OCX_VERSION)
  const serverKeys = serverIdentity(paths)
  const adminToken = crypto.randomBytes(32).toString("base64url")
  const adminPort = 0
  const state: CompanionState = {
    paths,
    config,
    upstream,
    api: new RemoteUpstreamApi(upstream),
    identity,
    devices: readDevices(paths),
    offers: new Map(),
    pending: new Map(),
    nonces: new NonceCache(),
    streams: new Map(),
    publicUrl,
    tunnelUrl,
    startedAt: new Date().toISOString(),
    adminToken,
    stopped: false,
  }
  // Limiters are deliberately in-memory: a restart clears counters while
  // device records, signatures, expiry, nonce/timestamp checks still apply.
  // Signed traffic is limited per device, pairing attempts per code hash and
  // pairing-status polls per pairing ID, so tunnel clients sharing one loopback
  // egress address do not share a budget. Only malformed/unauthorized envelope
  // attempts use an address ceiling, and that ceiling is evaluated before the
  // request body is read.
  const pairLimiter = new RateLimiter(1200)
  const pairCodeLimiter = new RateLimiter(5)
  const pairPollLimiter = new RateLimiter(120)
  const requestLimiter = new RateLimiter(1200)
  const floodLimiter = new RateLimiter(1200)
  const pairSubmitLimiter = new RateLimiter(20)

  const publicServer = Bun.serve({
    hostname: host,
    port,
    async fetch(request, server) {
      try {
        return await handlePublic(request, server, state, serverKeys.privateKey, pairLimiter, pairCodeLimiter, pairPollLimiter, requestLimiter, floodLimiter)
      } catch (error) {
        return errorResponse(error)
      }
    },
  })

  const adminServer = Bun.serve({
    hostname: "127.0.0.1",
    port: adminPort,
    async fetch(request) {
      try {
        return await handleAdmin(request, state, serverKeys.privateKey, pairSubmitLimiter)
      } catch (error) {
        return errorResponse(error)
      }
    },
  })

  const runtime: RemoteRuntime = {
    pid: process.pid,
    port: publicServer.port ?? port,
    adminPort: adminServer.port ?? 0,
    adminToken,
    publicUrl,
    tunnelUrl,
    host,
    mode: config.mode,
    startedAt: state.startedAt,
    upstreamUrl: upstream.endpoint.url,
    upstreamVersion: upstream.endpoint.version,
    serverFingerprint: identity.fingerprint,
  }

  const stop = () => {
    if (state.stopped) return
    state.stopped = true
    for (const pending of state.pending.values()) pending.status = "expired"
    closeAllStreams(state)
    publicServer.stop(true)
    adminServer.stop(true)
    options.onShutdown?.()
  }

  return { runtime, server: publicServer, admin: adminServer, state, stop }
}

async function handlePublic(
  request: Request,
  server: Server<undefined>,
  state: CompanionState,
  signingKey: crypto.KeyObject,
  pairLimiter: RateLimiter,
  pairCodeLimiter: RateLimiter,
  pairPollLimiter: RateLimiter,
  requestLimiter: RateLimiter,
  floodLimiter: RateLimiter,
) {
  const url = new URL(request.url)
  const method = request.method.toUpperCase()
  const address = server.requestIP(request)?.address ?? "unknown"
  setSecurityHeaders()
  if (method === "OPTIONS") return new Response(null, { status: 204 })

  if (method === "GET" && url.pathname === "/v1/health") {
    return json({
      name: state.identity.name,
      protocol: state.identity.protocolVersion,
      version: state.identity.version,
      serverFingerprint: state.identity.fingerprint,
      publicKey: state.identity.publicKey,
      pairing: state.config.pairingEnabled,
      upstream: state.api.version,
    })
  }

  if (method === "POST" && url.pathname === "/v1/pair") {
    if (!state.config.pairingEnabled) throw new HttpError(403, "Pairing is disabled on this host.", "pairing_disabled")
    if (!pairLimiter.check(address)) throw new HttpError(429, "Too many pairing attempts. Try again later.")
    const body = await readJson(request, MAX_PAIR_BODY)
    return pairRequest(state, body, address, signingKey, pairCodeLimiter)
  }

  if (method === "GET" && url.pathname.startsWith("/v1/pair/") && !url.pathname.includes("/admin/")) {
    const id = url.pathname.slice("/v1/pair/".length)
    if (!pairPollLimiter.check(id)) throw new HttpError(429, "Too many pairing status requests. Try again later.")
    const token = url.searchParams.get("token") ?? ""
    return pairStatus(state, id, token)
  }

  // Pre-auth gate: reject missing/malformed envelopes, unknown devices and
  // attacker-controlled bodies before buffering the body or running signature
  // verification. Signed traffic is budgeted per device (so devices sharing one
  // tunnel egress address cannot consume each other's allowance); malformed or
  // unauthorized envelopes are counted per address instead.
  const signedHeaders = parseSignedHeaders(request.headers)
  if ("error" in signedHeaders) {
    if (!floodLimiter.check(address)) throw new HttpError(429, "Request rate limit exceeded.")
    throw new HttpError(401, signedHeaders.error, "unauthorized")
  }
  const envelope = checkSignedEnvelope(signedHeaders, Date.now(), Date.parse(state.startedAt) || 0)
  if (!envelope.ok) {
    if (!floodLimiter.check(address)) throw new HttpError(429, "Request rate limit exceeded.")
    throw new HttpError(401, "Invalid device signature", "unauthorized")
  }
  const preDevice = state.devices.find((item) => item.id === signedHeaders.deviceID && deviceActive(item))
  if (!preDevice) {
    if (!floodLimiter.check(address)) throw new HttpError(429, "Request rate limit exceeded.")
    throw new HttpError(401, "Unknown, revoked or expired device", "unauthorized")
  }
  if (!requestLimiter.check(preDevice.id)) throw new HttpError(429, "Device request rate limit exceeded.")
  let body: Uint8Array
  let authenticatedDevice: DeviceRecord
  try {
    body = await readBody(request)
    authenticatedDevice = authenticate(state, request, url, body)
  } catch (error) {
    if (!(error instanceof HttpError && error.status === 413) && !floodLimiter.check(address)) {
      throw new HttpError(429, "Request rate limit exceeded.")
    }
    throw error
  }
  const effectiveScopes = authenticatedDevice.scopes.filter((item) => state.config.policy.scopes.includes(item))
  // Enforce current host policy even on records paired before the policy was
  // narrowed. The persisted device record is intentionally left untouched.
  const device = { ...authenticatedDevice, scopes: effectiveScopes }
  const scope = routeScope(method, url.pathname)
  if (!effectiveScopes.includes(scope)) {
    if (url.pathname.endsWith("/command") || url.pathname.endsWith("/commands")) {
      logRemote(state.paths, {
        event: "remote.command.denied",
        deviceID: authenticatedDevice.id,
        path: url.pathname,
        reason: "scope",
      })
    }
    throw new HttpError(403, `Device lacks the ${scope} permission`, "forbidden")
  }
  const availableCapabilities = capabilitiesForScopes(effectiveScopes)
  const missingCapabilities = requiredCapabilities(method, url.pathname).filter((capability) => !availableCapabilities.has(capability))
  if (missingCapabilities.length > 0) {
    if (url.pathname.endsWith("/command") || url.pathname.endsWith("/commands")) {
      logRemote(state.paths, {
        event: "remote.command.denied",
        deviceID: authenticatedDevice.id,
        path: url.pathname,
        reason: `capability:${missingCapabilities.join(",")}`,
      })
    }
    throw new HttpError(403, `Device lacks capability: ${missingCapabilities.join(", ")}`, "forbidden")
  }

  const projectMatch = /^\/v1\/projects\/([^/]+)(\/.*)?$/.exec(url.pathname)
  const sessionMatch = /^\/v1\/projects\/([^/]+)\/sessions\/([^/]+)(\/.*)?$/.exec(url.pathname)

  if (method === "GET" && url.pathname === "/v1/me") {
    return json({ device: publicDevice(device), server: state.identity, upstream: state.api.version })
  }

  if (method === "GET" && url.pathname === "/v1/projects") {
    const projects = await listProjects(state)
    return json({ projects: projects.map(publicProject) })
  }

  if (projectMatch && !sessionMatch) {
    const projectID = decodeURIComponent(projectMatch[1]!)
    const tail = projectMatch[2] ?? ""
    return await projectRoute(state, request, url, method, body, device, projectID, tail)
  }

  if (sessionMatch) {
    const projectID = decodeURIComponent(sessionMatch[1]!)
    const sessionID = decodeURIComponent(sessionMatch[2]!)
    const tail = sessionMatch[3] ?? ""
    const project = await getProject(state, projectID)
    const session = await getSession(state, project, sessionID)
    return await sessionRoute(state, request, url, method, body, device, project, session, tail)
  }

  if (method === "GET" && url.pathname === "/v1/diagnostics") {
    return json({
      connected: true,
      upstream: state.api.version,
      projects: (await listProjects(state)).length,
      sessions: state.devices.length,
      protocol: state.identity.protocolVersion,
      tunnel: Boolean(state.tunnelUrl),
    })
  }

  throw new HttpError(404, "Unknown remote endpoint", "not_found")
}

async function projectRoute(
  state: CompanionState,
  request: Request,
  url: URL,
  method: string,
  body: Uint8Array,
  device: DeviceRecord,
  projectID: string,
  tail: string,
) {
  const project = await getProject(state, projectID)
  if (method === "GET" && tail === "/worktrees") {
    const worktrees = await worktreeDirectories(state, project)
    return json({ worktrees })
  }
  if (method === "GET" && tail === "") {
    return json({ project: publicProject(project), worktrees: await worktreeDirectories(state, project) })
  }
  if (method === "GET" && tail === "/sessions") {
    const sessions = await upstreamSessions(state, project, url)
    return json({ sessions: sessions.map(publicSession), cursor: url.searchParams.get("cursor") ?? undefined })
  }
  if (method === "POST" && tail === "/sessions") {
    if (!device.scopes.includes("sessions")) throw new HttpError(403, "Device cannot create sessions")
    const payload = parseJsonBody(body)
    const textTitle = typeof payload.title === "string" ? payload.title.slice(0, 200) : undefined
    const agent = typeof payload.agent === "string" && /^[A-Za-z0-9._-]{1,100}$/.test(payload.agent) ? payload.agent : undefined
    const model = parseModelRef(payload.model)
    let directory = project.canonical
    if (typeof payload.directory === "string" && payload.directory.trim()) {
      if (state.config.policy.filesystem !== "host") {
        throw new HttpError(403, "Creating sessions in arbitrary folders requires host filesystem access", "filesystem_disabled")
      }
      if (!device.scopes.includes("files")) {
        throw new HttpError(403, "Device lacks files permission for custom session directories")
      }
      directory = resolveHostPath(payload.directory.trim())
      if (!fs.statSync(directory).isDirectory()) throw new HttpError(400, "Requested session directory is not a directory")
    }
    const result = await state.api.json<{ data: PublicSession }>("/api/session", {
      method: "POST",
      body: {
        ...(textTitle ? { title: textTitle } : {}),
        ...(agent ? { agent } : {}),
        ...(model ? { model } : {}),
        location: { directory },
      },
      query: { "location[directory]": directory },
    })
    return json({ session: publicSession(result.data) }, 201)
  }
  if (method === "GET" && tail === "/agents") {
    let cached = catalogCache.get(project.id)
    if (!cached?.agents?.length || Date.now() - cached.agentsAt > CATALOG_TTL_MS) {
      const result = await state.api.json<{ data: unknown[] }>("/api/agent", {
        query: { "location[directory]": project.canonical },
      })
      // Agent records include the full permission/ruleset payload. The phone only
      // renders identity and description; sending the rest makes the tunnel slow.
      const agents = result.data.flatMap((item) => {
        if (!item || typeof item !== "object") return []
        const value = item as Record<string, unknown>
        if (typeof value.id !== "string") return []
        return [{
          id: value.id,
          name: typeof value.name === "string" ? value.name : value.id,
          description: typeof value.description === "string" ? value.description : undefined,
          hidden: value.hidden === true,
        }]
      })
      cached = { agentsAt: Date.now(), agents, modelsAt: cached?.modelsAt ?? 0, models: cached?.models ?? [] }
      if (catalogCache.size >= MAX_CATALOG_CACHE && !catalogCache.has(project.id)) {
        const oldest = catalogCache.keys().next().value
        if (oldest !== undefined) catalogCache.delete(oldest)
      }
      catalogCache.set(project.id, cached)
    }
    return json({ agents: cached.agents })
  }
  if (method === "GET" && tail === "/models") {
    let cached = catalogCache.get(project.id)
    if (!cached?.models?.length || Date.now() - cached.modelsAt > CATALOG_TTL_MS) {
      const result = await state.api.json<{ data: unknown[] }>("/api/model", {
        query: { "location[directory]": project.canonical },
      })
      // Provider catalogs can be hundreds of kilobytes. Keep the switchable
      // identity fields only; model settings and capability payloads are host-side.
      const models = result.data.flatMap((item) => {
        if (!item || typeof item !== "object") return []
        const value = item as Record<string, unknown>
        if (typeof value.id !== "string" || typeof value.providerID !== "string") return []
        return [{
          id: value.id,
          name: typeof value.name === "string" ? value.name : value.id,
          providerID: value.providerID,
          status: typeof value.status === "string" ? value.status : undefined,
        }]
      })
      cached = { agentsAt: cached?.agentsAt ?? 0, agents: cached?.agents ?? [], modelsAt: Date.now(), models }
      if (catalogCache.size >= MAX_CATALOG_CACHE && !catalogCache.has(project.id)) {
        const oldest = catalogCache.keys().next().value
        if (oldest !== undefined) catalogCache.delete(oldest)
      }
      catalogCache.set(project.id, cached)
    }
    return json({ models: cached.models })
  }
  if (method === "GET" && tail === "/commands") {
    const result = await state.api.json<{ data: unknown[] }>("/api/command", {
      query: { "location[directory]": project.canonical },
    })
    return json({ commands: result.data })
  }
  if (tail.startsWith("/host/")) {
    if (!device.scopes.includes("files")) throw new HttpError(403, "Device lacks file permission")
    if (state.config.policy.filesystem !== "host") {
      throw new HttpError(403, "Host-wide filesystem access is disabled. Enable it on the host with `ocx remote config --set filesystem=host --yes`.", "filesystem_disabled")
    }
    if (method === "GET" && tail === "/host/roots") {
      return json({ filesystem: "host", roots: hostFilesystemRoots().map((root) => ({ path: root, label: root.replace(/[\\/]+$/, "") || root })) })
    }
    if (method === "GET" && tail === "/host/files") {
      const target = resolveHostPath(url.searchParams.get("path") ?? "")
      let stat: fs.Stats
      try {
        stat = fs.statSync(target)
      } catch {
        throw new HttpError(404, "Path not found")
      }
      if (!stat.isDirectory()) throw new HttpError(400, "Requested path is not a directory")
      let dirents: fs.Dirent[]
      try {
        dirents = fs.readdirSync(target, { withFileTypes: true })
      } catch {
        throw new HttpError(403, "Cannot read this directory")
      }
      const entries = dirents
        .filter((entry) => entry.name !== "." && entry.name !== "..")
        .map((entry) => ({
          path: path.join(target, entry.name),
          name: entry.name,
          type: entry.isDirectory() ? "directory" : "file",
        }))
        .filter((entry) => !isSensitiveHostPath(state.paths, entry.path))
      return json({ path: target, entries })
    }
    if (method === "GET" && tail === "/host/file") {
      const target = resolveHostPath(url.searchParams.get("path") ?? "")
      if (isSensitiveHostPath(state.paths, target)) {
        throw new HttpError(403, "Sensitive files are not exposed through remote preview", "sensitive_file")
      }
      let stat: fs.Stats
      try {
        stat = fs.statSync(target)
      } catch {
        throw new HttpError(404, "Path not found")
      }
      if (!stat.isFile()) throw new HttpError(400, "Requested path is not a file")
      if (stat.size > MAX_FILE) throw new HttpError(413, "File is larger than the remote preview limit")
      let buffer: Buffer
      try {
        buffer = readFileNoFollow(target)
      } catch {
        throw new HttpError(403, "Cannot read this file")
      }
      const binary = buffer.includes(0)
      return json({
        path: target,
        content: binary ? buffer.toString("base64") : buffer.toString("utf8"),
        encoding: binary ? "base64" : "utf8",
        contentType: "application/octet-stream",
        size: buffer.byteLength,
      })
    }
    if (method === "POST" && tail === "/host/folder") {
      const payload = parseJsonBody(body)
      if (typeof payload.parent !== "string" || typeof payload.name !== "string") {
        throw new HttpError(400, "A parent path and folder name are required")
      }
      const parent = resolveHostPath(payload.parent)
      if (isSensitiveHostPath(state.paths, parent)) {
        throw new HttpError(403, "Cannot create folders inside protected host state directories", "sensitive_file")
      }
      const name = payload.name.trim()
      if (!name || name === "." || name === ".." || name.length > 255 || /[\\/\0]/.test(name)) {
        throw new HttpError(400, "Invalid folder name")
      }
      const target = path.join(parent, name)
      if (!hostFilesystemRoots().some((root) => isInside(root, target))) throw new HttpError(403, "Folder is outside allowed roots")
      try {
        fs.mkdirSync(target, { recursive: false })
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? String(error.code) : ""
        if (code === "EEXIST") throw new HttpError(409, "A folder with that name already exists")
        throw new HttpError(403, "Cannot create this folder")
      }
      // Re-check the created directory after mkdir. A parent replaced by a
      // symlink/junction after the lexical check must not escape host roots.
      let created: string
      try {
        created = fs.realpathSync.native(target)
      } catch {
        throw new HttpError(403, "Created folder could not be verified")
      }
      if (!hostFilesystemRoots().some((root) => isInside(root, created)) || isSensitiveHostPath(state.paths, created)) {
        try { fs.rmdirSync(created) } catch {}
        throw new HttpError(403, "Folder is outside allowed roots")
      }
      logRemote(state.paths, { event: "remote.folder.created", deviceID: device.id, path: created })
      return json({ path: created }, 201)
    }
    throw new HttpError(404, "Unknown host filesystem endpoint", "not_found")
  }
  if (method === "GET" && tail === "/files") {
    const relative = safeRelative(url.searchParams.get("path") ?? "")
    const roots = await projectRoots(state, project)
    assertExistingPath(roots, relative)
    logRemote(state.paths, { event: "remote.files.read", deviceID: device.id, projectID: project.id, path: relative })
    const result = await state.api.json<{ location: Json; data: unknown[] }>("/api/fs/list", {
      query: { "location[directory]": project.canonical, path: relative },
    })
    return json({ location: result.location, entries: filterEntries(result.data, roots) })
  }
  if (method === "GET" && tail === "/file") {
    const relative = safeRelative(url.searchParams.get("path") ?? "")
    if (isSensitivePath(relative)) throw new HttpError(403, "Sensitive files are not exposed through remote preview", "sensitive_file")
    const roots = await projectRoots(state, project)
    const absolute = assertExistingPath(roots, relative)
    // Evaluate the sensitive-name filter on the canonical target too so a
    // symlink such as docs/readme -> .env cannot bypass it.
    if (isSensitivePath(absolute)) throw new HttpError(403, "Sensitive files are not exposed through remote preview", "sensitive_file")
    let stat: fs.Stats
    try {
      stat = fs.statSync(absolute)
    } catch {
      throw new HttpError(404, "Path not found")
    }
    if (!stat.isFile()) throw new HttpError(400, "Requested path is not a file")
    if (stat.size > MAX_FILE) throw new HttpError(413, "File is larger than the remote preview limit")
    const encoded = relative.split("/").map(encodeURIComponent).join("/")
    let result: { buffer: Uint8Array; contentType: string; status: number }
    try {
      result = await state.api.raw(`/api/fs/read/${encoded}`, {
        query: { "location[directory]": project.canonical },
        maxBytes: MAX_FILE,
      })
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 413) {
        throw new HttpError(413, "File is larger than the remote preview limit")
      }
      throw error
    }
    if (result.buffer.byteLength > MAX_FILE) throw new HttpError(413, "File is larger than the remote preview limit")
    logRemote(state.paths, { event: "remote.file.read", deviceID: device.id, projectID: project.id, path: relative, size: result.buffer.byteLength })
    const binary = result.buffer.includes(0)
    return json({
      path: relative,
      content: binary
        ? Buffer.from(result.buffer).toString("base64")
        : new TextDecoder().decode(result.buffer),
      encoding: binary ? "base64" : "utf8",
      contentType: result.contentType,
      size: result.buffer.byteLength,
    })
  }
  if (method === "GET" && tail === "/git/status") {
    const result = await state.api.json<{ location: Json; data: unknown[] }>("/api/vcs/status", {
      query: { "location[directory]": project.canonical },
    })
    return json({ location: result.location, changes: result.data })
  }
  if (method === "GET" && tail === "/git/diff") {
    const mode = url.searchParams.get("mode") ?? "working"
    if (!["working", "branch", "committed"].includes(mode)) throw new HttpError(400, "Invalid diff mode")
    const result = await state.api.json<{ location: Json; data: unknown[] }>("/api/vcs/diff", {
      query: {
        "location[directory]": project.canonical,
        mode,
        context: String(clampInt(url.searchParams.get("context"), 0, 20, 3)),
        ...(url.searchParams.get("base") ? { base: url.searchParams.get("base")! } : {}),
      },
    })
    return json({ location: result.location, files: result.data })
  }
  if (method === "GET" && tail === "/approvals") {
    const result = await state.api.json<unknown>("/api/permission/request", {
      query: { "location[directory]": project.canonical },
    })
    return json(result)
  }
  if (method === "GET" && tail === "/events") {
    return await proxyEvents(state, request, project, device)
  }
  throw new HttpError(404, "Unknown project endpoint", "not_found")
}

async function sessionRoute(
  state: CompanionState,
  request: Request,
  url: URL,
  method: string,
  body: Uint8Array,
  device: DeviceRecord,
  project: PublicProject,
  session: PublicSession,
  tail: string,
) {
  const location = session.location.directory
  if (method === "PATCH" && tail === "") {
    if (!device.scopes.includes("sessions")) throw new HttpError(403, "Device cannot rename sessions")
    const payload = parseJsonBody(body)
    const title = typeof payload.title === "string" ? payload.title.trim().slice(0, 200) : ""
    if (!title) throw new HttpError(400, "Session title is required")
    await state.api.json(`/api/session/${session.id}`, {
      method: "PATCH",
      query: { "location[directory]": location },
      body: { title },
    })
    const updated = await getSession(state, project, session.id)
    logRemote(state.paths, { event: "remote.session.renamed", deviceID: device.id, sessionID: session.id })
    return json({ session: publicSession(updated) })
  }
  if (method === "GET" && tail === "") {
    return json({ session: publicSession(session) })
  }
  if (method === "GET" && tail === "/messages") {
    const limit = clampInt(url.searchParams.get("limit"), 1, 200, 50)
    const order = url.searchParams.get("order") === "asc" ? "asc" : "desc"
    const query: Record<string, string | undefined> = {
      "location[directory]": location,
      limit: String(limit),
      // The engine rejects cursor+order together; a cursor token carries its own order.
      ...(url.searchParams.get("cursor") ? {} : { order }),
    }
    if (url.searchParams.get("cursor")) query.cursor = url.searchParams.get("cursor")!
    const result = await state.api.json<unknown>(`/api/session/${session.id}/message`, { query })
    return json(result)
  }
  if (method === "POST" && tail === "/prompt") {
    if (!device.scopes.includes("chat")) throw new HttpError(403, "Device lacks chat permission")
    const payload = parseJsonBody(body)
    const text = typeof payload.text === "string" ? payload.text : ""
    if (!text.trim() || text.length > 100_000) throw new HttpError(400, "Prompt text is required and limited to 100000 characters")
    if (payload.files !== undefined || payload.agents !== undefined || payload.skills !== undefined) {
      throw new HttpError(400, "Attachments and agent mentions are not enabled in this remote release")
    }
    const id = typeof payload.id === "string" ? payload.id : undefined
    if (id && !/^msg_[0-9a-f]{12}[0-9A-Za-z]{14}$/.test(id)) throw new HttpError(400, "Invalid client message ID")
    try {
      const result = await state.api.json<{ data: Json }>(`/api/session/${session.id}/prompt`, {
        method: "POST",
        query: { "location[directory]": location },
        body: {
          text,
          ...(id ? { id } : {}),
          delivery: payload.delivery === "queue" ? "queue" : "steer",
        },
      })
      logRemote(state.paths, {
        event: "remote.prompt.accepted",
        deviceID: device.id,
        projectID: project.id,
        sessionID: session.id,
        messageID: result.data?.id,
      })
      return json({ accepted: true, message: result.data })
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 409) {
        return json({ accepted: true, duplicate: true })
      }
      throw error
    }
  }
  if (method === "POST" && tail === "/interrupt") {
    if (!device.scopes.includes("chat")) throw new HttpError(403, "Device lacks chat permission")
    const result = await state.api.json<{ interrupted: boolean }>(`/api/session/${session.id}/interrupt`, {
      method: "POST",
      query: { "location[directory]": location },
    })
    logRemote(state.paths, { event: "remote.interrupt", deviceID: device.id, sessionID: session.id, interrupted: result.interrupted })
    return json(result)
  }
  if (method === "POST" && tail === "/agent") {
    if (!device.scopes.includes("models")) throw new HttpError(403, "Device lacks model permission")
    const payload = parseJsonBody(body)
    if (typeof payload.agent !== "string" || !/^[A-Za-z0-9._-]{1,100}$/.test(payload.agent)) {
      throw new HttpError(400, "Invalid agent")
    }
    await state.api.json(`/api/session/${session.id}/agent`, {
      method: "POST",
      query: { "location[directory]": location },
      body: { agent: payload.agent },
    })
    return json({ ok: true })
  }
  if (method === "POST" && tail === "/model") {
    if (!device.scopes.includes("models")) throw new HttpError(403, "Device lacks model permission")
    const model = parseModelRef(parseJsonBody(body).model)
    if (!model) throw new HttpError(400, "Invalid model")
    await state.api.json(`/api/session/${session.id}/model`, {
      method: "POST",
      query: { "location[directory]": location },
      body: { model },
    })
    return json({ ok: true })
  }
  if (method === "POST" && tail === "/fork") {
    if (!device.scopes.includes("sessions")) throw new HttpError(403, "Device lacks session permission")
    const payload = parseJsonBody(body)
    const result = await state.api.json<{ data: PublicSession }>(`/api/session/${session.id}/fork`, {
      method: "POST",
      query: { "location[directory]": location },
      body: typeof payload.before === "string" ? { before: payload.before } : {},
    })
    return json({ session: publicSession(result.data) }, 201)
  }
  if (method === "GET" && tail === "/diff") {
    const query: Record<string, string | undefined> = { "location[directory]": location }
    for (const key of ["from", "to"]) if (url.searchParams.get(key)) query[key] = url.searchParams.get(key)!
    query.context = String(clampInt(url.searchParams.get("context"), 0, 20, 3))
    const result = await state.api.json<{ data: unknown[] }>(`/api/session/${session.id}/diff`, { query })
    return json({ files: result.data })
  }
  if (method === "POST" && tail === "/command") {
    if (!device.scopes.includes("chat")) throw new HttpError(403, "Device lacks chat permission")
    const payload = parseJsonBody(body)
    const name = typeof payload.name === "string" ? payload.name.trim().replace(/^\//, "") : ""
    if (!name || name.length > 100 || !/^[A-Za-z0-9._:-]+$/.test(name)) throw new HttpError(400, "Invalid command name")
    const text = typeof payload.text === "string" ? payload.text : ""
    if (text.length > 100_000) throw new HttpError(400, "Command arguments are limited to 100000 characters")
    if (payload.files !== undefined || payload.agents !== undefined || payload.skills !== undefined) {
      throw new HttpError(400, "Command attachments and agent mentions are not enabled in this remote release")
    }
    await state.api.json<unknown>(`/api/session/${session.id}/command`, {
      method: "POST",
      query: { "location[directory]": location },
      body: { name, text, delivery: "steer" },
    })
    logRemote(state.paths, {
      event: "remote.command.accepted",
      deviceID: device.id,
      projectID: project.id,
      sessionID: session.id,
      command: name,
    })
    return json({ ok: true })
  }
  if (method === "GET" && tail === "/forms") {
    const result = await state.api.json<{ data: unknown[] }>(`/api/session/${session.id}/form`, {
      query: { "location[directory]": location },
    })
    return json({ forms: result.data })
  }
  const formMatch = /^\/forms\/([^/]+)(\/reply)?$/.exec(tail)
  if (formMatch) {
    const formID = decodeURIComponent(formMatch[1]!)
    if (method === "POST" && formMatch[2]) {
      if (!device.scopes.includes("approvals")) throw new HttpError(403, "Device lacks approval permission")
      const payload = parseJsonBody(body)
      if (!payload.answer || typeof payload.answer !== "object" || Array.isArray(payload.answer)) {
        throw new HttpError(400, "A form answer object is required")
      }
      await state.api.json(`/api/session/${session.id}/form/${encodeURIComponent(formID)}/reply`, {
        method: "POST",
        query: { "location[directory]": location },
        body: { answer: payload.answer },
      })
      logRemote(state.paths, { event: "remote.form.reply", deviceID: device.id, sessionID: session.id, formID })
      return json({ ok: true })
    }
    if (method === "DELETE" && !formMatch[2]) {
      if (!device.scopes.includes("approvals")) throw new HttpError(403, "Device lacks approval permission")
      const message = url.searchParams.get("message") ?? undefined
      await state.api.json(`/api/session/${session.id}/form/${encodeURIComponent(formID)}`, {
        method: "DELETE",
        query: { "location[directory]": location, ...(message ? { message } : {}) },
      })
      return json({ ok: true })
    }
    if (method === "GET" && !formMatch[2]) {
      const result = await state.api.json<{ data: unknown }>(`/api/session/${session.id}/form/${encodeURIComponent(formID)}`, {
        query: { "location[directory]": location },
      })
      return json({ form: result.data })
    }
  }
  if (method === "GET" && tail === "/permissions") {
    const result = await state.api.json<{ data: unknown[] }>(`/api/session/${session.id}/permission`, {
      query: { "location[directory]": location },
    })
    return json({ approvals: result.data })
  }
  const replyMatch = /^\/permissions\/([^/]+)\/reply$/.exec(tail)
  if (method === "POST" && replyMatch) {
    if (!device.scopes.includes("approvals")) throw new HttpError(403, "Device lacks approval permission")
    const payload = parseJsonBody(body)
    const decision = payload.decision
    if (decision !== "once" && decision !== "always" && decision !== "reject") {
      throw new HttpError(400, "Decision must be once, always or reject")
    }
    if (decision === "always" && payload.confirm !== true) {
      throw new HttpError(400, "Always-allow requires explicit confirmation")
    }
    await state.api.json(`/api/session/${session.id}/permission/${encodeURIComponent(decodeURIComponent(replyMatch[1]!))}/reply`, {
      method: "POST",
      query: { "location[directory]": location },
      body: { decision },
    })
    logRemote(state.paths, {
      event: "remote.permission.replied",
      deviceID: device.id,
      sessionID: session.id,
      requestID: replyMatch[1],
      decision,
    })
    return json({ ok: true })
  }
  throw new HttpError(404, "Unknown session endpoint", "not_found")
}

function authenticate(state: CompanionState, request: Request, url: URL, body: Uint8Array) {
  const parsed = parseSignedHeaders(request.headers)
  if ("error" in parsed) throw new HttpError(401, parsed.error, "unauthorized")
  const device = state.devices.find((item) => item.id === parsed.deviceID && deviceActive(item))
  if (!device) throw new HttpError(401, "Unknown, revoked or expired device", "unauthorized")
  const signature = verifyRequestSignature({
    method: request.method,
    pathWithQuery: `${url.pathname}${url.search}`,
    body,
    timestamp: parsed.timestamp,
    nonce: parsed.nonce,
    signature: parsed.signature,
    publicKey: device.publicKey,
    notBefore: Date.parse(state.startedAt) || 0,
  })
  if (!signature.ok) throw new HttpError(401, "Invalid device signature", "unauthorized")
  if (!state.nonces.accept(device.id, parsed.nonce)) throw new HttpError(401, "Replayed request nonce", "unauthorized")
  if (!device.lastSeenAt || Date.now() - Date.parse(device.lastSeenAt) > 30_000) {
    device.lastSeenAt = new Date().toISOString()
    writeDevices(state.paths, state.devices)
  }
  return device
}

export function routeScope(method: string, pathname: string): Scope {
  if (pathname.endsWith("/commands") || pathname.endsWith("/command")) return "commands"
  if (pathname.includes("/forms")) return "approvals"
  if (pathname.includes("/diff")) return "diff"
  if (/\/(agent|model)$/.test(pathname)) return "models"
  if (pathname.includes("/git/status")) return "diff"
  if (pathname.includes("/permissions") || pathname.endsWith("/approvals")) return "approvals"
  if (pathname.includes("/file") || pathname.includes("/files") || pathname.endsWith("/folder")) return "files"
  if (pathname.includes("/prompt") || pathname.includes("/interrupt")) return "chat"
  if (pathname.endsWith("/events")) return "sessions"
  if (pathname.includes("/sessions") || pathname.includes("/agents") || pathname.includes("/models")) return "sessions"
  if (pathname === "/v1/projects" || pathname.startsWith("/v1/projects/")) return "projects"
  if (pathname.startsWith("/v1/me") || pathname.startsWith("/v1/diagnostics")) return "projects"
  return "sessions"
}

async function pairRequest(state: CompanionState, body: Json, address: string, signingKey: crypto.KeyObject, codeLimiter: RateLimiter) {
  if (!state.config.pairingEnabled) throw new HttpError(403, "Pairing is disabled on this host.", "pairing_disabled")
  const code = typeof body.code === "string" ? normalizePairingCode(body.code) : ""
  if (code.length !== 12) throw new HttpError(400, "Pairing code is required")
  const normalizedHash = hashSecret(code)
  // Rate limit per submitted code identity instead of by client address: in
  // tunnel mode every client arrives from loopback, so an address bucket would
  // let invalid traffic lock out legitimate pairing attempts. Invalid random
  // codes each occupy their own bucket and are bounded by the pre-body ceiling.
  if (!codeLimiter.check(normalizedHash)) throw new HttpError(429, "Too many pairing attempts for this code. Try again later.")
  const nowForOffer = Date.now()
  const offer = [...state.offers.values()].find(
    (item) => !item.used && item.expiresAt > nowForOffer && safeEqualText(item.codeHash, normalizedHash),
  )
  if (!offer) {
    logRemote(state.paths, { event: "remote.pair.rejected", reason: "invalid-code", address })
    throw new HttpError(401, "Pairing code is invalid or expired", "pairing_expired")
  }
  const pendingCount = [...state.pending.values()].filter(
    (item) => item.status === "pending" && item.expiresAt > nowForOffer,
  ).length
  if (pendingCount >= MAX_PENDING_PAIRINGS) {
    logRemote(state.paths, { event: "remote.pair.rejected", reason: "pending-cap", address })
    throw new HttpError(429, "Too many pending pairing requests. Try again later.", "rate_limited")
  }
  const device = body.device && typeof body.device === "object" ? (body.device as Json) : {}
  const cleanLabel = (value: string, limit: number) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit)
  const name = typeof device.name === "string" ? cleanLabel(device.name, 80) : ""
  const platform = typeof device.platform === "string" ? cleanLabel(device.platform, 40) || "Android" : "Android"
  const publicKeyInput = typeof device.publicKey === "string" ? device.publicKey : ""
  if (!name) throw new HttpError(400, "Device name is required")
  let publicKey: string
  try {
    publicKey = devicePublicKey(publicKeyInput).spki
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid device public key")
  }
  const id = `dev_${crypto.randomBytes(12).toString("base64url")}`
  const pollToken = crypto.randomBytes(32).toString("base64url")
  const now = Date.now()
  const pending: PendingPairing = {
    id: crypto.randomBytes(12).toString("base64url"),
    code,
    codeHash: offer.codeHash,
    pollToken,
    pollTokenHash: hashSecret(pollToken),
    deviceName: name,
    platform,
    publicKey,
    appVersion: typeof device.appVersion === "string" ? device.appVersion.slice(0, 40) : undefined,
    address,
    createdAt: now,
    expiresAt: Math.min(offer.expiresAt, now + 5 * 60_000),
    status: "pending",
    deviceID: id,
  }
  // The offer is consumed only once the request is fully validated; this
  // function has no await between the offer check and this point.
  offer.used = true
  state.pending.set(pending.id, pending)
  logRemote(state.paths, { event: "remote.pair.requested", deviceID: id, name, platform, address })
  return json({
    pairingId: pending.id,
    pollToken,
    expiresAt: new Date(pending.expiresAt).toISOString(),
    server: state.identity,
    serverProof: signServerValue(signingKey, pairingProof({ code, deviceID: id, devicePublicKey: publicKey, timestamp: now })),
    serverProofTimestamp: now,
    status: "pending",
  })
}

function pairStatus(state: CompanionState, id: string, token: string) {
  const pending = state.pending.get(id)
  if (!pending) throw new HttpError(404, "Pairing request expired or the companion restarted. Generate a new code on the computer and try again.", "pairing_expired")
  if (!token || !safeEqualText(hashSecret(token), pending.pollTokenHash)) {
    throw new HttpError(401, "Invalid pairing poll token", "unauthorized")
  }
  if (pending.expiresAt <= Date.now() && pending.status === "pending") pending.status = "expired"
  if (pending.status === "approved") {
    const device = state.devices.find((item) => item.id === pending.deviceID)
    // A terminal result is delivered once; the poll token/request row is then
    // consumed so a leaked token cannot re-read device state or later changes.
    state.pending.delete(id)
    if (!device) throw new HttpError(401, "Paired device was revoked", "unauthorized")
    return json({ status: "approved", device: publicDevice(device), server: state.identity })
  }
  if (pending.status === "rejected" || pending.status === "expired") {
    state.pending.delete(id)
  }
  return json({ status: pending.status, expiresAt: new Date(pending.expiresAt).toISOString() })
}

async function handleAdmin(request: Request, state: CompanionState, signingKey: crypto.KeyObject, limiter: RateLimiter) {
  setSecurityHeaders()
  const url = new URL(request.url)
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? ""
  if (!token || !safeEqualText(token, state.adminToken)) throw new HttpError(401, "Admin token required", "unauthorized")
  const method = request.method.toUpperCase()

  if (method === "POST" && url.pathname === "/v1/admin/config/reload") {
    const next = await readConfig(state.paths)
    state.config = {
      ...next,
      host: state.config.host,
      port: state.config.port,
      mode: state.config.mode,
      tunnel: state.config.tunnel,
    }
    // Active streams captured the old policy/allowlist at connect time; force
    // them to reconnect so narrowed scopes are enforced immediately.
    closeAllStreams(state)
    if (!state.config.pairingEnabled) invalidatePairings(state)
    logRemote(state.paths, { event: "remote.config.reloaded", pairing: state.config.pairingEnabled })
    return json({ config: state.config })
  }
  if (method === "GET" && url.pathname === "/v1/admin/status") {
    return json({
      status: "running",
      protocol: state.identity.protocolVersion,
      version: OCX_VERSION,
      upstream: state.api.version,
      publicUrl: state.publicUrl,
      tunnelUrl: state.tunnelUrl,
      devices: state.devices.map(publicDevice),
      pending: state.config.pairingEnabled
        ? [...state.pending.values()].filter((item) => item.status === "pending").map(publicPending)
        : [],
    })
  }
  if (method === "POST" && url.pathname === "/v1/admin/pair") {
    if (!state.config.pairingEnabled) throw new HttpError(403, "New device pairing is disabled")
    if (!limiter.check("pair-create")) throw new HttpError(429, "Too many pairing offers")
    const now = Date.now()
    const code = createPairingCode()
    const offer: PairingOffer = {
      id: crypto.randomBytes(12).toString("base64url"),
      code,
      codeHash: hashSecret(code),
      expiresAt: now + state.config.pairingTtlSeconds * 1000,
      used: false,
    }
    state.offers.set(offer.id, offer)
    for (const [key, item] of state.offers) if (item.expiresAt <= now || item.used) state.offers.delete(key)
    logRemote(state.paths, { event: "remote.pair.created", offerID: offer.id })
    return json({ id: offer.id, code, displayCode: displayPairingCode(code), expiresAt: new Date(offer.expiresAt).toISOString(), publicUrl: state.publicUrl })
  }
  if (method === "GET" && url.pathname === "/v1/admin/pending") {
    return json({
      pending: state.config.pairingEnabled
        ? [...state.pending.values()].filter((item) => item.status === "pending").map(publicPending)
        : [],
    })
  }
  const pendingMatch = /^\/v1\/admin\/pair\/([^/]+)(?:\/(approve|reject))?$/.exec(url.pathname)
  if (pendingMatch) {
    const pending = state.pending.get(decodeURIComponent(pendingMatch[1]!))
    if (!pending) throw new HttpError(404, "Pairing request not found")
    const action = pendingMatch[2]
    if (method === "GET" && !action) return json({ pending: publicPending(pending) })
    if (method === "POST" && action === "approve") {
      if (!state.config.pairingEnabled) throw new HttpError(403, "New device pairing is disabled", "pairing_disabled")
      if (pending.expiresAt <= Date.now() || pending.status !== "pending") throw new HttpError(410, "Pairing request expired")
      if (state.devices.some((d) => d.id === pending.deviceID && !d.revokedAt)) throw new HttpError(409, "Device already paired")
      const now = new Date()
      const scopes = state.config.policy.scopes.filter((scope) => scope !== "terminal" || state.config.policy.terminal)
      const device: DeviceRecord = {
        id: pending.deviceID!,
        name: pending.deviceName,
        platform: pending.platform,
        publicKey: pending.publicKey,
        scopes,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + state.config.policy.deviceTtlDays * 86_400_000).toISOString(),
        appVersion: pending.appVersion,
        lastAddress: pending.address,
      }
      state.devices.push(device)
      writeDevices(state.paths, state.devices)
      pending.status = "approved"
      logRemote(state.paths, {
        event: "remote.pair.approved",
        deviceID: device.id,
        name: device.name,
        platform: device.platform,
        scopes,
      })
      return json({ device: publicDevice(device) })
    }
    if (method === "POST" && action === "reject") {
      pending.status = "rejected"
      logRemote(state.paths, { event: "remote.pair.rejected", deviceID: pending.deviceID })
      return json({ ok: true })
    }
  }
  const renameMatch = /^\/v1\/admin\/devices\/([^/]+)\/rename$/.exec(url.pathname)
  if (method === "POST" && renameMatch) {
    const device = state.devices.find((item) => item.id === decodeURIComponent(renameMatch[1]!))
    if (!device) throw new HttpError(404, "Device not found")
    const payload = await readJson(request)
    const name = typeof payload.name === "string" ? payload.name.trim().slice(0, 80) : ""
    if (!name) throw new HttpError(400, "Device name is required")
    device.name = name
    writeDevices(state.paths, state.devices)
    logRemote(state.paths, { event: "remote.device.renamed", deviceID: device.id, name })
    return json({ device: publicDevice(device) })
  }
  if (method === "POST" && url.pathname === "/v1/admin/devices/revoke-all") {
    const now = new Date().toISOString()
    let count = 0
    for (const device of state.devices) {
      if (device.revokedAt) continue
      device.revokedAt = now
      count++
      for (const close of [...(state.streams.get(device.id) ?? [])]) close()
      state.streams.delete(device.id)
    }
    writeDevices(state.paths, state.devices)
    logRemote(state.paths, { event: "remote.devices.revoked-all", count })
    return json({ revoked: count })
  }
  const revokeMatch = /^\/v1\/admin\/devices\/([^/]+)\/revoke$/.exec(url.pathname)
  if (method === "POST" && revokeMatch) {
    const device = state.devices.find((item) => item.id === decodeURIComponent(revokeMatch[1]!))
    if (!device) throw new HttpError(404, "Device not found")
    device.revokedAt = new Date().toISOString()
    writeDevices(state.paths, state.devices)
    for (const close of [...(state.streams.get(device.id) ?? [])]) close()
    state.streams.delete(device.id)
    logRemote(state.paths, { event: "remote.device.revoked", deviceID: device.id, name: device.name })
    return json({ revoked: true, device: publicDevice(device) })
  }
  if (method === "POST" && url.pathname === "/v1/admin/shutdown") {
    logRemote(state.paths, { event: "remote.shutdown" })
    setTimeout(() => process.kill(process.pid, "SIGTERM"), 50).unref?.()
    return json({ stopping: true })
  }
  throw new HttpError(404, "Unknown admin endpoint", "not_found")
}

async function listProjects(state: CompanionState): Promise<PublicProject[]> {
  const cached = state.projectsCache
  const projects = cached && Date.now() - cached.at < 5_000
    ? cached.data
    : await state.api.json<PublicProject[]>("/api/project")
  if (!cached || Date.now() - cached.at >= 5_000) state.projectsCache = { at: Date.now(), data: projects }
  const allowed = state.config.policy.allowedProjects
  return allowed.length ? projects.filter((project) => allowed.includes(project.id)) : projects
}

async function getProject(state: CompanionState, id: string) {
  const project = (await listProjects(state)).find((item) => item.id === id)
  if (!project) throw new HttpError(404, "Project not found or not authorized", "not_found")
  return project
}

async function worktreeDirectories(state: CompanionState, project: PublicProject) {
  try {
    const list = await state.api.json<Array<{ directory: string; strategy?: string }>>(`/api/worktree`, {
      query: { projectID: project.id },
    })
    return list.map((item) => item.directory).filter((directory) => isInside(project.canonical, directory))
  } catch {
    return []
  }
}

async function projectRoots(state: CompanionState, project: PublicProject) {
  return [project.canonical, ...(await worktreeDirectories(state, project))]
}

async function upstreamSessions(state: CompanionState, project: PublicProject, url: URL) {
  const query: Record<string, string | undefined> = {
    "location[directory]": project.canonical,
    project: project.id,
    limit: String(clampInt(url.searchParams.get("limit"), 1, 100, 50)),
  }
  for (const key of ["cursor", "search", "archived", "order"]) {
    const value = url.searchParams.get(key)
    if (value) query[key] = value
  }
  const result = await state.api.json<{ data: PublicSession[] }>("/api/session", { query })
  // Subagent (child) sessions stay visible: the phone marks them and can open
  // their transcript, so their work is inspectable instead of hidden.
  return result.data.filter((session) => session.projectID === project.id)
}

async function getSession(state: CompanionState, project: PublicProject, sessionID: string) {
  if (!/^ses_[0-9A-Za-z]{1,64}$/.test(sessionID)) throw new HttpError(400, "Invalid session ID")
  let session: PublicSession | undefined
  try {
    const result = await state.api.json<{ data: PublicSession }>(`/api/session/${sessionID}`, {
      query: { "location[directory]": project.canonical },
    })
    session = result.data
  } catch {
    const result = await state.api.json<{ data: PublicSession[] }>("/api/session", {
      query: { "location[directory]": project.canonical, project: project.id, limit: "200" },
    })
    session = result.data.find((item) => item.id === sessionID)
  }
  if (!session || session.projectID !== project.id) throw new HttpError(404, "Session not found in this project", "not_found")
  if (!session.location || typeof session.location.directory !== "string") throw new HttpError(502, "Invalid upstream session")
  return session
}

function publicProject(project: PublicProject) {
  const directory = typeof project.canonical === "string" ? project.canonical : ""
  return {
    id: project.id,
    name: project.name || (directory ? path.basename(directory) : project.id),
    directory,
    vcs: project.vcs,
    time: project.time,
  }
}

function publicSession(session: PublicSession) {
  return {
    id: session.id,
    projectID: session.projectID,
    title: session.title,
    parentID: session.parentID,
    agent: session.agent,
    model: session.model,
    outcome: session.outcome,
    cost: session.cost,
    tokens: session.tokens,
    time: session.time,
    location: { directory: session.location.directory },
    status: session.outcome === "failed" ? "failed" : undefined,
  }
}

function publicDevice(device: DeviceRecord) {
  return {
    id: device.id,
    name: device.name,
    platform: device.platform,
    scopes: device.scopes,
    createdAt: device.createdAt,
    lastSeenAt: device.lastSeenAt,
    expiresAt: device.expiresAt,
    revokedAt: device.revokedAt,
    appVersion: device.appVersion,
  }
}

function publicPending(pending: PendingPairing) {
  return {
    id: pending.id,
    deviceName: pending.deviceName,
    platform: pending.platform,
    appVersion: pending.appVersion,
    address: pending.address,
    createdAt: new Date(pending.createdAt).toISOString(),
    expiresAt: new Date(pending.expiresAt).toISOString(),
    status: pending.status,
  }
}

function hostFilesystemRoots() {
  if (process.platform === "win32") {
    const roots: string[] = []
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const root = `${letter}:\\`
      try {
        if (fs.statSync(root).isDirectory()) roots.push(root)
      } catch {}
    }
    return roots.length ? roots : [path.parse(process.cwd()).root]
  }
  return ["/"]
}

function hostSensitiveRoots(paths: OcxPaths) {
  const roots = new Set<string>()
  const add = (value: string) => {
    try {
      roots.add(fs.realpathSync.native(value))
    } catch {
      roots.add(path.resolve(value))
    }
  }
  // Companion config/devices/runtime/server-key, OCX engine state containing
  // service registration, OCX config/credentials, and the upstream engine state.
  add(remotePaths(paths).state)
  add(paths.state)
  add(paths.config)
  add(path.join(paths.home, ".local", "state", "opencode"))
  return roots
}

/**
 * Host filesystem mode is intentionally broad, but the host's own credential
 * and companion state files must never be exposed through remote previews.
 */
export function isSensitiveHostPath(paths: OcxPaths, target: string) {
  if (isSensitivePath(target)) return true
  const base = path.basename(target).toLowerCase()
  if (/^service(?:-[a-z0-9._-]+)?\.json$/.test(base)) return true
  if (base === "runtime.json" || base === "server-key.pem" || base === "devices.json") return true
  return [...hostSensitiveRoots(paths)].some((root) => isInside(root, target))
}

function closeAllStreams(state: CompanionState) {
  for (const streams of [...state.streams.values()]) {
    for (const close of [...streams]) close()
  }
  state.streams.clear()
}

function invalidatePairings(state: CompanionState) {
  for (const offer of state.offers.values()) offer.used = true
  state.offers.clear()
  for (const pending of state.pending.values()) {
    if (pending.status === "pending") pending.status = "expired"
  }
}

function resolveHostPath(input: string) {
  if (!input || input.includes("\0") || !path.isAbsolute(input)) throw new HttpError(400, "An absolute host path is required")
  let real: string
  try {
    real = fs.realpathSync.native(path.resolve(input))
  } catch {
    throw new HttpError(404, "Path not found")
  }
  if (!hostFilesystemRoots().some((root) => isInside(root, real))) {
    throw new HttpError(403, "Path is outside the allowed filesystem roots")
  }
  return real
}

function filterEntries(entries: unknown[], roots: string[]) {
  return entries.filter((entry) => {
    if (!entry || typeof entry !== "object") return false
    const value = entry as Record<string, unknown>
    const entryPath = typeof value.path === "string" ? value.path : undefined
    if (!entryPath) return true
    try {
      return roots.some((root) => isInside(root, path.resolve(root, entryPath)))
    } catch {
      return false
    }
  })
}

function safeRelative(input: string) {
  if (input.includes("\0")) throw new HttpError(400, "Invalid path")
  if (path.isAbsolute(input)) throw new HttpError(400, "Absolute paths are not allowed")
  const normalized = input.replaceAll("\\", "/").replace(/^\/+/, "")
  if (normalized.split("/").some((segment) => segment === "..")) throw new HttpError(400, "Path traversal is not allowed")
  return normalized
}

export function readFileNoFollow(file: string) {
  const nofollow = typeof fs.constants.O_NOFOLLOW === "number" ? fs.constants.O_NOFOLLOW : 0
  const fd = fs.openSync(file, fs.constants.O_RDONLY | nofollow)
  try {
    const stat = fs.fstatSync(fd)
    if (!stat.isFile()) throw new Error("not a regular file")
    if (stat.size > MAX_FILE) throw new Error("file too large")
    return fs.readFileSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

function assertExistingPath(roots: string[], relative: string) {
  const first = roots[0]
  if (!first) throw new HttpError(404, "Project has no accessible directory")
  const target = path.resolve(first, relative)
  if (!roots.some((root) => isInside(root, target))) throw new HttpError(403, "Path is outside the project")
  let real: string
  try {
    real = fs.realpathSync.native(target)
  } catch {
    throw new HttpError(404, "Path not found")
  }
  if (!roots.some((root) => {
    try {
      return isInside(fs.realpathSync.native(root), real)
    } catch {
      return isInside(root, real)
    }
  })) {
    throw new HttpError(403, "Path escapes the project through a symlink")
  }
  return real
}

async function proxyEvents(state: CompanionState, request: Request, project: PublicProject, device: DeviceRecord) {
  const streamSet = state.streams.get(device.id) ?? new Set<() => void>()
  if (streamSet.size >= MAX_STREAMS_PER_DEVICE) {
    throw new HttpError(429, "Too many concurrent event streams", "rate_limited")
  }
  let cancelled = false
  let closeStream: (() => void) | undefined
  const reservedClose = () => {
    cancelled = true
    closeStream?.()
  }
  // Reserve the per-device slot synchronously before any await so concurrent
  // stream requests cannot all observe the same open count.
  streamSet.add(reservedClose)
  state.streams.set(device.id, streamSet)
  const releaseSlot = () => {
    streamSet.delete(reservedClose)
    if (streamSet.size === 0) state.streams.delete(device.id)
  }

  let upstreamReader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    const sessions = new Set<string>()
    try {
      const initial = await state.api.json<{ data: PublicSession[] }>("/api/session", {
        query: { "location[directory]": project.canonical, project: project.id, limit: "200" },
      })
      for (const session of initial.data) sessions.add(session.id)
    } catch {}
    const projectLocationRoots = await projectRoots(state, project)
    if (cancelled) throw new HttpError(401, "Device or stream was closed", "unauthorized")
    let upstreamResponse: Response
    try {
      upstreamResponse = await state.api.stream("/api/event", {})
    } catch (error) {
      throw new HttpError(502, error instanceof Error ? error.message : "Upstream event stream unavailable", "upstream_unavailable")
    }
    if (cancelled) {
      await upstreamResponse.body?.cancel().catch(() => {})
      throw new HttpError(401, "Device or stream was closed", "unauthorized")
    }
    const reader = upstreamResponse.body?.getReader()
    if (!reader) throw new HttpError(502, "Upstream event stream unavailable", "upstream_unavailable")
    upstreamReader = reader
    const encoder = new TextEncoder()
    const decoder = new TextDecoder()
    let closed = false
    let interval: ReturnType<typeof setInterval> | undefined
    let expiryTimer: ReturnType<typeof setTimeout> | undefined
    let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined

    const finish = () => {
      if (closed) return
      closed = true
      clearInterval(interval)
      if (expiryTimer) clearTimeout(expiryTimer)
      reader.cancel().catch(() => {})
      try {
        controllerRef?.close()
      } catch {}
      releaseSlot()
    }
    closeStream = finish

    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controllerRef = controller
          const send = (data: string) => {
            if (closed) return false
            const desired = controller.desiredSize
            if (desired !== null && desired < -64) {
              finish()
              return false
            }
            try {
              controller.enqueue(encoder.encode(data))
              return true
            } catch {
              finish()
              return false
            }
          }
          send(`retry: 3000\nevent: hello\ndata: ${JSON.stringify({ protocol: state.identity.protocolVersion, projectID: project.id, at: new Date().toISOString() })}\n\n`)
          interval = setInterval(() => send(`: heartbeat ${Date.now()}\n\n`), 20_000)
          // Credential expiry closes an already-open stream without waiting for
          // the device's next request.
          const expiresAt = Date.parse(device.expiresAt)
          if (Number.isFinite(expiresAt)) {
            expiryTimer = setTimeout(() => finish(), Math.max(0, expiresAt - Date.now()))
            const timer = expiryTimer as unknown as { unref?: () => void }
            timer.unref?.()
          }
          request.signal.addEventListener("abort", () => finish(), { once: true })
          void (async () => {
            let buffer = ""
            try {
              while (!closed) {
                const chunk = await reader.read()
                if (chunk.done) break
                buffer += decoder.decode(chunk.value, { stream: true })
                if (buffer.length > MAX_SSE_BUFFER) {
                  finish()
                  break
                }
                let boundary = buffer.indexOf("\n\n")
                while (boundary !== -1) {
                  const frame = buffer.slice(0, boundary)
                  buffer = buffer.slice(boundary + 2)
                  boundary = buffer.indexOf("\n\n")
                  const dataLine = frame
                    .split("\n")
                    .find((line) => line.startsWith("data:"))
                  if (!dataLine) continue
                  let event: Record<string, unknown>
                  try {
                    event = JSON.parse(dataLine.slice(5).trim()) as Record<string, unknown>
                  } catch {
                    continue
                  }
                  if (event.type === "server.connected") {
                    send(`event: connected\ndata: ${JSON.stringify(event)}\n\n`)
                    continue
                  }
                  if (event.type === "session.created" && event.data && typeof event.data === "object") {
                    const data = event.data as Record<string, unknown>
                    if (data.projectID === project.id) {
                      sessions.add(String(data.sessionID ?? ""))
                      send(`data: ${JSON.stringify(event)}\n\n`)
                    }
                    continue
                  }
                  if (event.type === "session.deleted" && event.data && typeof event.data === "object") {
                    const sessionID = String((event.data as Record<string, unknown>).sessionID ?? "")
                    if (sessions.has(sessionID)) {
                      sessions.delete(sessionID)
                      send(`data: ${JSON.stringify(event)}\n\n`)
                    }
                    continue
                  }
                  if (eventNeedsApprovals(event.type)) {
                    const current = state.devices.find((item) => item.id === device.id && deviceActive(item))
                    const effective = current ? current.scopes.filter((scope) => state.config.policy.scopes.includes(scope)) : []
                    if (!effective.includes("approvals")) continue
                  }
                  const location = event.location as { directory?: unknown } | undefined
                  const directory = location?.directory
                  const inProject = typeof directory === "string" && projectLocationRoots.some((root) => isInside(root, directory))
                  const data = event.data && typeof event.data === "object" ? (event.data as Record<string, unknown>) : undefined
                  const sessionID = typeof data?.sessionID === "string" ? data.sessionID : undefined
                  if (inProject || (sessionID && sessions.has(sessionID))) send(`data: ${JSON.stringify(event)}\n\n`)
                }
              }
            } catch {
              // The client reconnects and reloads authoritative session state.
            } finally {
              finish()
            }
          })()
        },
        cancel() {
          finish()
        },
      }),
      {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          connection: "keep-alive",
          "x-accel-buffering": "no",
        },
      },
    )
  } catch (error) {
    if (upstreamReader) upstreamReader.cancel().catch(() => {})
    releaseSlot()
    throw error
  }
}

async function readBody(request: Request, maxBytes = MAX_BODY) {
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > maxBytes) throw new HttpError(413, "Request body too large")
  const stream = request.body
  if (!stream) return new Uint8Array()
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        throw new HttpError(413, "Request body too large")
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const buffer = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    buffer.set(chunk, offset)
    offset += chunk.byteLength
  }
  return buffer
}

async function readJson(request: Request, maxBytes = MAX_BODY) {
  const body = await readBody(request, maxBytes)
  try {
    const value = JSON.parse(new TextDecoder().decode(body)) as unknown
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error()
    return value as Json
  } catch {
    throw new HttpError(400, "Request body must be a JSON object")
  }
}

function parseJsonBody(body: Uint8Array) {
  try {
    const value = JSON.parse(new TextDecoder().decode(body)) as unknown
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error()
    return value as Json
  } catch {
    throw new HttpError(400, "Request body must be a JSON object")
  }
}

function parseModelRef(value: unknown) {
  if (!value || typeof value !== "object") return undefined
  const record = value as Record<string, unknown>
  if (typeof record.providerID !== "string" || typeof record.id !== "string") return undefined
  if (record.providerID.length > 100 || record.id.length > 200) return undefined
  return {
    providerID: record.providerID,
    id: record.id,
    ...(typeof record.variant === "string" ? { variant: record.variant } : {}),
  }
}

function clampInt(value: string | null, min: number, max: number, fallback: number) {
  const parsed = value === null ? Number.NaN : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, Math.floor(parsed)))
}

function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
  })
}

function setSecurityHeaders() {
  // Headers are attached to every response individually; this helper documents the intent
  // and keeps header policy in one place for the server wrappers.
}

function errorResponse(error: unknown) {
  const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" }
  if (error instanceof HttpError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status, headers })
  }
  if (error instanceof Error) {
    return Response.json({ error: { code: "internal", message: error.message.slice(0, 500) } }, { status: 500, headers })
  }
  return Response.json({ error: { code: "internal", message: "Remote request failed" } }, { status: 500, headers })
}
