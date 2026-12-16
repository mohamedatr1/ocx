import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { resolvePaths, type OcxPaths } from "@opencode/ocx/paths"
import { selfCommand } from "@opencode/ocx/util/self"
import { createCompanion, type Companion } from "./server"
import {
  DEFAULT_SCOPES,
  isLoopbackURL,
  detectPrivateAddress,
  logRemote,
  pidAlive,
  readConfig,
  readDevices,
  readRuntime,
  removeRuntime,
  remotePaths,
  writeConfig,
  writeDevices,
  writeRuntime,
  type DeviceRecord,
  type RemoteConfig,
  type RemoteRuntime,
} from "./store"
import { discoverUpstream, Upstream, assertCompatible } from "./upstream"
import { openTunnel, type TunnelHandle } from "./tunnel"

export type StartedCompanion = {
  companion: Companion
  runtime: RemoteRuntime
  tunnel?: TunnelHandle
  close: () => Promise<void>
}

export function adminURL(runtime: Pick<RemoteRuntime, "adminPort">) {
  return `http://127.0.0.1:${runtime.adminPort}`
}

export async function adminRequest<T>(
  runtime: Pick<RemoteRuntime, "adminPort" | "adminToken">,
  pathname: string,
  options: { method?: string; body?: unknown; timeout?: number } = {},
): Promise<T> {
  const response = await fetch(adminURL(runtime) + pathname, {
    method: options.method ?? "GET",
    headers: {
      authorization: `Bearer ${runtime.adminToken}`,
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: AbortSignal.timeout(options.timeout ?? 30_000),
  })
  const text = await response.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = text
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error?: { message?: unknown } }).error?.message ?? response.statusText)
        : response.statusText
    throw new Error(message)
  }
  return data as T
}

export async function pingRuntime(runtime: RemoteRuntime) {
  try {
    const response = await fetch(adminURL(runtime) + "/v1/admin/status", {
      headers: { authorization: `Bearer ${runtime.adminToken}` },
      signal: AbortSignal.timeout(2000),
    })
    return response.ok
  } catch {
    return false
  }
}

export async function companionRuntimeState(paths: OcxPaths) {
  const runtime = readRuntime(paths)
  if (!runtime) return { runtime: undefined as RemoteRuntime | undefined, alive: false, responsive: false }
  if (!pidAlive(runtime.pid)) {
    removeRuntime(paths)
    return { runtime: undefined as RemoteRuntime | undefined, alive: false, responsive: false }
  }
  const responsive = await pingRuntime(runtime)
  return { runtime: responsive ? runtime : undefined, alive: true, responsive }
}

export async function liveRuntime(paths: OcxPaths): Promise<RemoteRuntime | undefined> {
  return (await companionRuntimeState(paths)).runtime
}

/**
 * Admin mutations (revoke/rename) must only fall back to an offline file edit
 * when no live companion process owns in-memory device state. A process that is
 * alive but failed the admin ping would otherwise keep authorizing a device and
 * overwrite the disk revocation on its next write.
 */
async function runtimeForAdminMutation(paths: OcxPaths, action: string) {
  const state = await companionRuntimeState(paths)
  if (state.runtime) return state.runtime
  if (state.alive) {
    throw new Error(
      `The remote companion process is running but did not answer its admin endpoint; refusing to ${action} offline while the live process could overwrite it. Retry or stop the companion first.`,
    )
  }
  return undefined
}

export function resolveBind(config: RemoteConfig) {
  if (config.mode === "tunnel") return { host: "127.0.0.1", reachable: false }
  if (config.host !== "auto") {
    return { host: config.host, reachable: config.host !== "127.0.0.1" && config.host !== "::1" && config.host !== "localhost" }
  }
  const privateAddress = detectPrivateAddress()
  return privateAddress
    ? { host: privateAddress, reachable: true }
    : { host: "127.0.0.1", reachable: false }
}

export function privateURL(config: RemoteConfig, host: string, port: number) {
  const address = host === "0.0.0.0" || host === "::" ? detectPrivateAddress() ?? "127.0.0.1" : host
  return `http://${address.includes(":") && !address.startsWith("[") ? `[${address}]` : address}:${port}`
}

export async function startForeground(paths: OcxPaths = resolvePaths()): Promise<StartedCompanion> {
  const config = await readConfig(paths)
  if (config.mode === "disabled") throw new Error('Remote access is disabled. Run "ocx remote start" to enable it.')
  const endpoint = await discoverUpstream(paths, true)
  if (!endpoint) {
    throw new Error('The OCX engine service is not running. Run "ocx service start" and retry.')
  }
  const upstream = new Upstream(endpoint)
  const info = assertCompatible(await upstream.info())
  const binding = resolveBind(config)
  if (config.host === "0.0.0.0" || config.host === "::") {
    process.stderr.write(
      "Warning: OCX Remote is bound to every interface because the configured host is a wildcard. Prefer a Tailscale address or the tunnel mode.\n",
    )
  }
  const initialURL = privateURL(config, binding.host, config.port)
  let companion: Companion | undefined
  let tunnel: TunnelHandle | undefined
  let closing = false
  const close = async () => {
    if (closing) return
    closing = true
    await tunnel?.close().catch(() => {})
    companion?.stop()
    removeRuntime(paths)
  }
  const shutdown = () => {
    void close().finally(() => {
      process.exitCode = 0
      setTimeout(() => process.exit(0), 50)
    })
  }
  process.once("SIGINT", shutdown)
  process.once("SIGTERM", shutdown)
  try {
    companion = createCompanion({
      paths,
      config,
      upstream,
      host: binding.host,
      port: config.port,
      publicUrl: initialURL,
      onShutdown: () => {
        void close()
      },
    })
    const state = companion.state
    let runtime = companion.runtime
    writeRuntime(paths, runtime)
    logRemote(paths, {
      event: "remote.start",
      port: companion.server.port,
      host: binding.host,
      mode: config.mode,
      upstream: info.version,
    })
    process.stdout.write(
      [
        `OCX Remote listening on ${initialURL}`,
        `Admin IPC: ${adminURL(runtime)} (loopback only)`,
        `Upstream: ${endpoint.url} (engine ${info.version})`,
        `Mode: ${config.mode}${binding.reachable ? "" : " (loopback only)"}`,
        "",
      ].join(os.EOL),
    )
    if (config.mode === "tunnel" && config.tunnel.enabled) {
      process.stdout.write("Starting secure OpenTunnel route; this can take a minute..." + os.EOL)
      try {
        tunnel = await openTunnel({
          route: config.tunnel.route,
          target: `127.0.0.1:${companion.server.port}`,
          onURL: (url) => {
            if (!url) return
            state.publicUrl = url
            state.tunnelUrl = url
            runtime = { ...runtime, publicUrl: url, tunnelUrl: url }
            writeRuntime(paths, runtime)
            process.stdout.write(`Remote tunnel: ${url}` + os.EOL)
          },
        })
        state.publicUrl = tunnel.url
        state.tunnelUrl = tunnel.url
        runtime = { ...runtime, publicUrl: tunnel.url, tunnelUrl: tunnel.url }
        writeRuntime(paths, runtime)
        logRemote(paths, { event: "remote.tunnel.connected", route: config.tunnel.route })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        process.stderr.write(`Remote tunnel failed: ${message}. Local remote control remains available on ${initialURL}.` + os.EOL)
        logRemote(paths, { event: "remote.tunnel.failed", message })
      }
    }
    await new Promise<void>(() => {})
    return { companion, runtime, tunnel, close }
  } catch (error) {
    await close()
    throw error
  }
}

export async function spawnCompanion(paths: OcxPaths = resolvePaths()) {
  const existing = await liveRuntime(paths)
  if (existing) return existing
  removeRuntime(paths)
  const [executable, ...prefix] = selfCommand()
  if (!executable) throw new Error("Cannot resolve the OCX executable")
  const logFile = path.join(remotePaths(paths).state, "daemon.log")
  fs.mkdirSync(path.dirname(logFile), { recursive: true })
  const fd = fs.openSync(logFile, "a", 0o600)
  try {
    fs.writeSync(fd, `\n--- ${new Date().toISOString()} starting ocx remote ---\n`)
    const child = spawn(executable, [...prefix, "remote", "serve"], {
      detached: true,
      stdio: ["ignore", fd, fd],
      env: { ...process.env },
      windowsHide: true,
    })
    child.unref()
  } finally {
    fs.closeSync(fd)
  }
  const deadline = Date.now() + 40_000
  while (Date.now() < deadline) {
    await Bun.sleep(300)
    const runtime = readRuntime(paths)
    if (runtime && pidAlive(runtime.pid) && (await pingRuntime(runtime))) return runtime
  }
  throw new Error(`OCX Remote did not start. Check ${logFile}`)
}

export async function waitForTunnel(paths: OcxPaths, timeoutMs = 180_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const runtime = readRuntime(paths)
    if (runtime?.publicUrl?.startsWith("https://")) return runtime
    const config = await readConfig(paths)
    if (!config.tunnel.enabled) throw new Error("Remote tunnel is not enabled")
    await Bun.sleep(500)
  }
  throw new Error("Timed out waiting for the remote tunnel. Run `ocx remote logs` and check network/proxy settings.")
}

export async function stopCompanion(paths: OcxPaths = resolvePaths()) {
  const runtime = readRuntime(paths)
  if (!runtime) return { stopped: false, unverified: false, revokedSessions: true }
  if (!pidAlive(runtime.pid)) {
    removeRuntime(paths)
    return { stopped: false, unverified: false, revokedSessions: true }
  }
  // Only signal a PID after the admin token has proven this process is the
  // companion that wrote runtime.json. A stale runtime file whose PID was later
  // reused by an unrelated process must never be killed.
  let verified = false
  try {
    await adminRequest(runtime, "/v1/admin/shutdown", { method: "POST", timeout: 3000 })
    verified = true
  } catch {}
  const deadline = Date.now() + 5000
  while (Date.now() < deadline && pidAlive(runtime.pid)) await Bun.sleep(200)
  if (pidAlive(runtime.pid)) {
    if (!verified) verified = await pingRuntime(runtime)
    if (!verified) {
      logRemote(paths, { event: "remote.stop.unverified", pid: runtime.pid })
      return { stopped: false, unverified: true, revokedSessions: true }
    }
    try {
      process.kill(runtime.pid, "SIGTERM")
    } catch {}
    await Bun.sleep(500)
    if (pidAlive(runtime.pid)) {
      try {
        process.kill(runtime.pid, "SIGKILL")
      } catch {}
    }
  }
  removeRuntime(paths)
  logRemote(paths, { event: "remote.stop" })
  return { stopped: true, unverified: false, revokedSessions: true }
}

export async function enablePrivate(paths: OcxPaths, host?: string) {
  const config = await readConfig(paths)
  const next: RemoteConfig = {
    ...config,
    mode: "private",
    host: host ?? config.host,
    tunnel: { ...config.tunnel, enabled: false },
  }
  await writeConfig(paths, next)
  return next
}

export async function enableTunnel(paths: OcxPaths) {
  const config = await readConfig(paths)
  const next: RemoteConfig = {
    ...config,
    mode: "tunnel",
    host: "127.0.0.1",
    tunnel: {
      ...config.tunnel,
      enabled: true,
      consentAt: config.tunnel.consentAt ?? new Date().toISOString(),
    },
  }
  await writeConfig(paths, next)
  return next
}

export async function disableRemote(paths: OcxPaths) {
  const config = await readConfig(paths)
  await writeConfig(paths, {
    ...config,
    mode: "disabled",
    tunnel: { ...config.tunnel, enabled: false },
  })
  return stopCompanion(paths)
}

export type PendingPairing = {
  id: string
  deviceName: string
  platform: string
  appVersion?: string
  address?: string
  createdAt: string
  expiresAt: string
  status: string
}

export async function createPairingOffer(paths: OcxPaths, runtime: RemoteRuntime) {
  const config = await readConfig(paths)
  // In tunnel mode the companion starts on loopback and only learns its public
  // tunnel URL once the tunnel connects. Creating an offer before that point
  // embeds http://127.0.0.1:<port> in the QR code, which a phone resolves to
  // itself and can never reach. Wait for the tunnel URL first.
  const current = config.mode === "tunnel" ? await waitForTunnel(paths) : runtime
  const offer = await adminRequest<{
    id: string
    code: string
    displayCode: string
    expiresAt: string
    publicUrl: string
  }>(current, "/v1/admin/pair", { method: "POST" })
  if (isLoopbackURL(offer.publicUrl)) {
    throw new Error(
      `Pairing offer points at ${offer.publicUrl}, which a phone cannot reach. ` +
        "Start remote access with a reachable address (`ocx remote start`, `ocx remote doctor`, or `ocx remote pair --remote`).",
    )
  }
  return offer
}

export async function listPending(runtime: RemoteRuntime) {
  const result = await adminRequest<{ pending: PendingPairing[] }>(runtime, "/v1/admin/pending")
  return result.pending
}

export async function approvePairing(runtime: RemoteRuntime, id: string) {
  return adminRequest<{ device: DeviceRecord }>(runtime, `/v1/admin/pair/${encodeURIComponent(id)}/approve`, {
    method: "POST",
  })
}

export async function rejectPairing(runtime: RemoteRuntime, id: string) {
  return adminRequest(runtime, `/v1/admin/pair/${encodeURIComponent(id)}/reject`, { method: "POST" })
}

export async function renameDevice(paths: OcxPaths, id: string, name: string) {
  const runtime = await runtimeForAdminMutation(paths, "rename device records")
  if (runtime) {
    return adminRequest<{ device: DeviceRecord }>(runtime, `/v1/admin/devices/${encodeURIComponent(id)}/rename`, {
      method: "POST",
      body: { name },
    })
  }
  const devices = readDevices(paths)
  const device = devices.find((item) => item.id === id)
  if (!device) throw new Error(`Unknown device: ${id}`)
  device.name = name.trim().slice(0, 80)
  writeDevices(paths, devices)
  logRemote(paths, { event: "remote.device.renamed", deviceID: id, name: device.name, offline: true })
  return { device }
}

export async function revokeAllDevices(paths: OcxPaths) {
  const runtime = await runtimeForAdminMutation(paths, "revoke devices")
  if (runtime) {
    return adminRequest<{ revoked: number }>(runtime, "/v1/admin/devices/revoke-all", { method: "POST" })
  }
  const devices = readDevices(paths)
  const now = new Date().toISOString()
  let revoked = 0
  for (const device of devices) {
    if (device.revokedAt) continue
    device.revokedAt = now
    revoked++
  }
  writeDevices(paths, devices)
  logRemote(paths, { event: "remote.devices.revoked-all", count: revoked, offline: true })
  return { revoked }
}

export async function revokeDevice(paths: OcxPaths, id: string) {
  const runtime = await runtimeForAdminMutation(paths, "revoke a device")
  if (runtime) {
    return adminRequest<{ revoked: boolean; device: DeviceRecord }>(
      runtime,
      `/v1/admin/devices/${encodeURIComponent(id)}/revoke`,
      { method: "POST" },
    )
  }
  const devices = readDevices(paths)
  const device = devices.find((item) => item.id === id)
  if (!device) throw new Error(`Unknown device: ${id}`)
  device.revokedAt = new Date().toISOString()
  writeDevices(paths, devices)
  logRemote(paths, { event: "remote.device.revoked", deviceID: id, name: device.name, offline: true })
  return { revoked: true, device }
}

export function offlineDevices(paths: OcxPaths) {
  return readDevices(paths)
}

export async function status(paths: OcxPaths = resolvePaths()) {
  const config = await readConfig(paths)
  const runtime = await liveRuntime(paths)
  if (!runtime) {
    return {
      running: false,
      mode: config.mode,
      enabled: config.mode !== "disabled",
      publicUrl: undefined,
      tunnelUrl: undefined,
      upstream: undefined,
      serverFingerprint: undefined,
      devices: readDevices(paths),
      pending: [],
    }
  }
  const state = await adminRequest<{
    publicUrl: string
    tunnelUrl?: string
    upstream: string
    devices: DeviceRecord[]
    pending: PendingPairing[]
  }>(runtime, "/v1/admin/status")
  return {
    running: true,
    mode: config.mode,
    enabled: config.mode !== "disabled",
    publicUrl: state.publicUrl,
    tunnelUrl: state.tunnelUrl,
    upstream: state.upstream,
    serverFingerprint: runtime.serverFingerprint,
    devices: state.devices,
    pending: state.pending,
    pid: runtime.pid,
    adminUrl: adminURL(runtime),
  }
}

export function defaultScopes(): string[] {
  return [...DEFAULT_SCOPES]
}

export function remoteHostname() {
  return os.hostname()
}
