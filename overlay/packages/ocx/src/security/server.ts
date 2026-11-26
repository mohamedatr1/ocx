import fs from "node:fs"
import path from "node:path"
import { opencodePaths, type OpencodePaths } from "../paths.js"
import { run } from "../util/process.js"

export type ServerInspection = {
  readonly defaultBind: string
  readonly passwordConfigured: boolean
  readonly configured?: {
    readonly hostname?: string
    readonly port?: number
    readonly passwordPresent: boolean
    readonly cors: readonly string[]
  }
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
  const serviceConfig = readServiceConfig(paths.config)
  const passwordConfigured = Boolean(env.OPENCODE_SERVER_PASSWORD || serviceConfig?.password)
  const configured = serviceConfig
    ? {
        hostname: serviceConfig.hostname,
        port: serviceConfig.port,
        passwordPresent: Boolean(serviceConfig.password || env.OPENCODE_SERVER_PASSWORD),
        cors: serviceConfig.cors ?? [],
      }
    : undefined
  if (configured?.hostname && !isLoopbackHost(configured.hostname)) {
    if (!configured.passwordPresent) {
      findings.push({
        severity: "high",
        id: "server-config-unauthenticated-remote",
        message: `service config binds ${configured.hostname}:${configured.port ?? "?"} without a password`,
      })
    }
    findings.push({
      severity: "medium",
      id: "server-config-non-loopback",
      message: `service config binds beyond loopback: ${configured.hostname}:${configured.port ?? "?"}`,
    })
  }
  if (configured?.cors.some((origin) => origin === "*" || origin === "null")) {
    findings.push({
      severity: "medium",
      id: "server-cors-wildcard",
      message: `service config allows wildcard CORS: ${configured.cors.join(", ")}`,
    })
  }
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
    defaultBind: configured?.hostname ?? "127.0.0.1",
    passwordConfigured,
    configured,
    service,
    liveListeners,
    findings,
    notes,
  }
}

function readServiceConfig(config: string): { hostname?: string; port?: number; password?: string; cors?: string[] } | undefined {
  try {
    const file = fs.readdirSync(config).find((name) => /^service(?:-[^.]+)?\.json$/.test(name))
    if (!file) return
    const parsed = JSON.parse(fs.readFileSync(path.join(config, file), "utf8")) as Record<string, unknown>
    return {
      hostname: typeof parsed.hostname === "string" ? parsed.hostname : undefined,
      port: typeof parsed.port === "number" ? parsed.port : undefined,
      password: typeof parsed.password === "string" ? parsed.password : undefined,
      cors: Array.isArray(parsed.cors) ? parsed.cors.filter((item): item is string => typeof item === "string") : undefined,
    }
  } catch {
    return undefined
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
