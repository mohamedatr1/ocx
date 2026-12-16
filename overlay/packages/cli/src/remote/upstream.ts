import fs from "node:fs"
import path from "node:path"
import { opencodePaths, type OcxPaths } from "@opencode/ocx/paths"
import { selfCommand } from "@opencode/ocx/util/self"
import { OCX_UPSTREAM_VERSION } from "@opencode/ocx/version"

export type UpstreamEndpoint = {
  url: string
  password: string
  pid?: number
  version?: string
  registration?: string
}

export type UpstreamInfo = {
  version: string
  pid: number
  hostname?: string
  urls: string[]
  capabilities?: { persistentPty?: boolean }
}

type Json = Record<string, unknown>

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message)
  }
}

function serviceFiles(paths: OcxPaths) {
  const roots = [opencodePaths(process.env, paths.home).state, path.join(paths.home, ".local", "state", "opencode")]
  const files = new Set<string>()
  for (const root of roots) {
    try {
      for (const name of fs.readdirSync(root)) {
        if (/^service(?:-[A-Za-z0-9._-]+)?\.json$/.test(name)) files.add(path.join(root, name))
      }
    } catch {}
  }
  return [...files]
}

function readRegistration(file: string): UpstreamEndpoint | undefined {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as {
      url?: unknown
      password?: unknown
      pid?: unknown
      version?: unknown
    }
    if (typeof parsed.url !== "string" || typeof parsed.password !== "string") return undefined
    const url = new URL(parsed.url)
    if (!["http:", "https:"].includes(url.protocol)) return undefined
    return {
      url: parsed.url.replace(/\/+$/, ""),
      password: parsed.password,
      pid: typeof parsed.pid === "number" ? parsed.pid : undefined,
      version: typeof parsed.version === "string" ? parsed.version : undefined,
      registration: file,
    }
  } catch {
    return undefined
  }
}

function authHeader(password: string) {
  return `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}`
}

export async function probeEndpoint(endpoint: UpstreamEndpoint, timeout = 2000) {
  try {
    const response = await fetch(`${endpoint.url}/api/info`, {
      headers: { authorization: authHeader(endpoint.password) },
      signal: AbortSignal.timeout(timeout),
    })
    if (!response.ok) return undefined
    const info = (await response.json()) as UpstreamInfo
    if (!info || typeof info.version !== "string") return undefined
    return { ...endpoint, version: info.version }
  } catch {
    return undefined
  }
}

export async function discoverUpstream(paths: OcxPaths, start = false): Promise<UpstreamEndpoint | undefined> {
  const overrideUrl = process.env.OCX_REMOTE_UPSTREAM_URL
  const overridePassword = process.env.OCX_REMOTE_UPSTREAM_PASSWORD
  if (overrideUrl && overridePassword) {
    const endpoint = { url: overrideUrl.replace(/\/+$/, ""), password: overridePassword }
    const probed = await probeEndpoint(endpoint)
    if (probed) return probed
    return undefined
  }
  for (const file of serviceFiles(paths)) {
    const endpoint = readRegistration(file)
    if (!endpoint) continue
    const probed = await probeEndpoint(endpoint)
    if (probed) return probed
  }
  if (!start) return undefined
  const command = [...selfCommand(), "service", "start"]
  try {
    const child = Bun.spawn({
      cmd: command,
      stdio: ["ignore", "ignore", "ignore"],
      env: { ...process.env, OPENCODE_CLIENT: "ocx-remote" },
    })
    const deadline = Date.now() + 60_000
    while (Date.now() < deadline) {
      await Bun.sleep(500)
      for (const file of serviceFiles(paths)) {
        const endpoint = readRegistration(file)
        if (!endpoint) continue
        const probed = await probeEndpoint(endpoint)
        if (probed) return probed
      }
    }
    child.kill()
  } catch {}
  return undefined
}

export class Upstream {
  constructor(readonly endpoint: UpstreamEndpoint) {}

  private async request(
    method: string,
    pathname: string,
    input: { query?: Record<string, string | undefined>; body?: unknown; timeout?: number } = {},
  ) {
    const url = new URL(this.endpoint.url + pathname)
    for (const [key, value] of Object.entries(input.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, value)
    }
    const headers: Record<string, string> = {
      authorization: authHeader(this.endpoint.password),
      accept: "application/json",
    }
    let body: string | undefined
    if (input.body !== undefined) {
      body = JSON.stringify(input.body)
      headers["content-type"] = "application/json"
    }
    const response = await fetch(url, {
      method,
      headers,
      body,
      signal: input.timeout === 0 ? undefined : AbortSignal.timeout(input.timeout ?? 30_000),
    })
    if (!response.ok) {
      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        payload = await response.text().catch(() => undefined)
      }
      throw new UpstreamError(upstreamMessage(payload, response.statusText), response.status, payload)
    }
    return response
  }

  async info() {
    return this.request("GET", "/api/info").then((response) => response.json() as Promise<UpstreamInfo>)
  }

  async json<T = Json>(
    pathname: string,
    input: { method?: string; query?: Record<string, string | undefined>; body?: unknown; timeout?: number } = {},
  ) {
    const response = await this.request(input.method ?? "GET", pathname, input)
    // Several control endpoints (agent/model switch, command execution, form and
    // permission replies) answer 204 No Content. `response.json()` throws there.
    const body = await response.text()
    if (!body) return undefined as T
    return JSON.parse(body) as T
  }

  async raw(
    pathname: string,
    input: { method?: string; query?: Record<string, string | undefined>; body?: unknown; timeout?: number; headers?: Record<string, string>; maxBytes?: number } = {},
  ) {
    const response = await this.request(input.method ?? "GET", pathname, input)
    const contentType = response.headers.get("content-type") ?? "application/octet-stream"
    if (input.maxBytes === undefined) {
      const buffer = new Uint8Array(await response.arrayBuffer())
      return { buffer, contentType, status: response.status }
    }
    const reader = response.body?.getReader()
    if (!reader) return { buffer: new Uint8Array(), contentType, status: response.status }
    const chunks: Uint8Array[] = []
    let total = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > input.maxBytes) {
          await reader.cancel().catch(() => {})
          throw new UpstreamError("Response exceeds the requested byte limit", 413)
        }
        chunks.push(value)
      }
    } finally {
      try {
        reader.releaseLock()
      } catch {}
    }
    const buffer = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) {
      buffer.set(chunk, offset)
      offset += chunk.byteLength
    }
    return { buffer, contentType, status: response.status }
  }

  async stream(pathname: string, query: Record<string, string | undefined>) {
    const url = new URL(this.endpoint.url + pathname)
    for (const [key, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(key, value)
    const response = await fetch(url, {
      headers: {
        authorization: authHeader(this.endpoint.password),
        accept: "text/event-stream",
      },
      signal: AbortSignal.timeout(24 * 60 * 60 * 1000),
    })
    if (!response.ok || !response.body) {
      throw new UpstreamError(`Upstream event stream refused with HTTP ${response.status}`, response.status)
    }
    return response
  }
}

export function locationQuery(directory: string) {
  return { "location[directory]": directory }
}

export function upstreamMessage(payload: unknown, fallback: string) {
  if (typeof payload === "string" && payload.trim()) return payload.slice(0, 1000)
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>
    for (const key of ["message", "error", "detail"]) {
      if (typeof record[key] === "string") return record[key] as string
    }
  }
  return fallback || "Upstream request failed"
}

export function assertCompatible(info: UpstreamInfo) {
  const supported = OCX_UPSTREAM_VERSION.split(".").slice(0, 2).join(".")
  const actual = info.version.split(".").slice(0, 2).join(".")
  if (actual !== supported) {
    throw new Error(
      `OCX Remote requires the pinned OpenCode ${OCX_UPSTREAM_VERSION} server; found ${info.version}. Run "ocx service restart" after updating.`,
    )
  }
  return info
}
