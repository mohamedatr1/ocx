import fs from "node:fs"
import path from "node:path"
import { opencodePaths, type OpencodePaths } from "../paths.js"
import { run } from "../util/process.js"

export type ServerInspection = {
  readonly defaultBind: string
  readonly passwordConfigured: boolean
  readonly service?: {
    readonly url: string
    readonly version?: string
    readonly loopback: boolean
    readonly passwordPresent: boolean
  }
  readonly liveListeners: { address: string; port: number; pid?: number }[]
  readonly findings: { severity: "high" | "medium" | "low"; id: string; message: string }[]
  readonly notes: string[]
}

export async function inspectServer(options: { paths?: OpencodePaths; live?: boolean; env?: NodeJS.ProcessEnv } = {}): Promise<ServerInspection> {
  const env = options.env ?? process.env
  const paths = options.paths ?? opencodePaths(env)
  const findings: ServerInspection["findings"] = []
  const notes: string[] = []
  const passwordConfigured = Boolean(env.OPENCODE_SERVER_PASSWORD)
  let service: ServerInspection["service"] | undefined

  const serviceFile = findServiceFile(paths.state)
  if (serviceFile) {
    try {
      const data = JSON.parse(fs.readFileSync(serviceFile, "utf8")) as { url?: string; version?: string; password?: string }
      if (data.url) {
        const url = new URL(data.url)
        const loopback = isLoopbackHost(url.hostname)
        service = { url: url.origin, version: data.version, loopback, passwordPresent: Boolean(data.password || passwordConfigured) }
        if (!loopback && !service.passwordPresent) {
          findings.push({
            severity: "high",
            id: "server-unauthenticated-remote",
            message: `background server is reachable at a non-loopback address without OPENCODE_SERVER_PASSWORD: ${url.host}`,
          })
        }
        if (!loopback) {
          findings.push({
            severity: "medium",
            id: "server-non-loopback",
            message: `background server is bound beyond loopback: ${url.host}`,
          })
        }
      }
    } catch {
      notes.push(`could not parse ${path.basename(serviceFile)}; it was not used for the server check`)
    }
  } else {
    notes.push("no background service state file was found")
  }

  if (!passwordConfigured) {
    notes.push("OPENCODE_SERVER_PASSWORD is not set; a manually started non-loopback server would be unauthenticated")
  }

  const liveListeners = options.live ? await inspectListeners() : []
  for (const listener of liveListeners) {
    if (isLoopbackAddress(listener.address)) continue
    findings.push({
      severity: "medium",
      id: "listener-non-loopback",
      message: `a TCP listener is bound to a non-loopback address: ${listener.address}:${listener.port}`,
    })
  }

  return {
    defaultBind: "127.0.0.1",
    passwordConfigured,
    service,
    liveListeners,
    findings,
    notes,
  }
}

function findServiceFile(state: string) {
  try {
    return fs
      .readdirSync(state)
      .filter((name) => /^service(?:-[^.]+)?\.json$/.test(name))
      .map((name) => path.join(state, name))
      .find((file) => fs.existsSync(file))
  } catch {
    return undefined
  }
}

function isLoopbackHost(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "").replace(/^::ffff:/, "").toLowerCase()
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host.startsWith("127.")
}

function isLoopbackAddress(address: string) {
  const value = address.replace(/^\[|\]$/g, "").replace(/^::ffff:/, "").toLowerCase()
  return value === "localhost" || value === "::1" || value === "0:0:0:0:0:0:0:1" || value.startsWith("127.")
}

async function inspectListeners() {
  const listeners: { address: string; port: number; pid?: number }[] = []
  if (process.platform === "win32") {
    const result = await run("netstat", ["-ano", "-p", "tcp"], { timeoutMs: 15_000 })
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = /^\s*TCP\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)/.exec(line)
      if (!match?.[1] || !match[2]) continue
      listeners.push({ address: match[1], port: Number(match[2]), pid: match[3] ? Number(match[3]) : undefined })
    }
    return listeners
  }
  if (process.platform === "linux") {
    const result = await run("ss", ["-ltnp"], { timeoutMs: 15_000 })
    for (const line of result.stdout.split(/\r?\n/).slice(1)) {
      const match = /^\s*LISTEN\s+\d+\s+\d+\s+(\S+):(\d+)/.exec(line)
      if (!match?.[1] || !match[2]) continue
      listeners.push({ address: match[1], port: Number(match[2]) })
    }
    return listeners
  }
  const result = await run("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN"], { timeoutMs: 15_000 })
  for (const line of result.stdout.split(/\r?\n/).slice(1)) {
    const match = /\s(\S+):(\d+)\s+\(LISTEN\)/.exec(line)
    if (!match?.[1] || !match[2]) continue
    listeners.push({ address: match[1], port: Number(match[2]) })
  }
  return listeners
}
