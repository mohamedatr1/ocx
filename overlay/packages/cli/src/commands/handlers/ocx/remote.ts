import { renderSVG, renderUnicodeCompact } from "@opencode/util/qr"
import fs from "node:fs"
import path from "node:path"
import { resolvePaths } from "@opencode/ocx/paths"
import { OcxError } from "@opencode/ocx/util/errors"
import { color, confirm, field, heading, isInteractive, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler, optional } from "./_run"
import {
  createPairingOffer,
  enablePrivate,
  enableTunnel,
  liveRuntime,
  listPending,
  offlineDevices,
  resolveBind,
  spawnCompanion,
  startForeground,
  status,
  stopCompanion,
  waitForTunnel,
  adminRequest,
  approvePairing,
  rejectPairing,
  revokeDevice,
  renameDevice,
  revokeAllDevices,
} from "../../../remote/service"
import { ALL_SCOPES, detectPrivateAddress, readConfig, readRemoteLog, updateConfig, writeConfig, type RemoteConfig, type RemoteRuntime, type Scope } from "../../../remote/store"
import { discoverUpstream } from "../../../remote/upstream"

function qrPayload(input: { publicUrl: string; code: string; fingerprint: string; publicKey?: string }) {
  const params = new URLSearchParams({
    v: "1",
    u: input.publicUrl,
    c: input.code,
    f: input.fingerprint,
  })
  if (input.publicKey) params.set("s", input.publicKey)
  return `ocx://pair?${params.toString()}`
}

function printPairing(
  input: {
    code: string
    displayCode: string
    expiresAt: string
    publicUrl: string
    fingerprint: string
    publicKey?: string
  },
  paths: ReturnType<typeof resolvePaths>,
) {
  const payload = qrPayload(input)
  const imagePath = path.join(paths.state, "remote", "pairing-qr.svg")
  fs.mkdirSync(path.dirname(imagePath), { recursive: true })
  fs.writeFileSync(imagePath, renderSVG(payload, { border: 4 }), { mode: 0o600 })
  const rows = renderUnicodeCompact(payload, { border: 4 }).split("\n")
  line("")
  line(color.bold("OCX Remote pairing"))
  field("Address", input.publicUrl)
  field("Code", input.displayCode)
  field("Expires", new Date(input.expiresAt).toLocaleString())
  field("Server", input.fingerprint)
  field("QR image", imagePath)
  line("")
  for (const row of rows) line("  " + row)
  line("")
  line("Scan with OCX Remote. The code is single-use and expires automatically.")
  line("If the terminal code is distorted, open the QR image above and scan that.")
  line("Manual fallback: open OCX Remote -> Add computer -> Enter address and code.")
  if (input.publicUrl.includes("127.0.0.1") || input.publicUrl.includes("localhost")) {
    line(color.yellow("This address is loopback-only; a phone cannot reach it. Use `ocx remote pair --remote` for cross-network pairing."))
  }
  line("")
  return payload
}

async function waitForPairing(
  paths: ReturnType<typeof resolvePaths>,
  runtime: RemoteRuntime,
  offer: { id: string; expiresAt: string; publicUrl: string },
  autoYes: boolean,
  json: boolean,
) {
  let approved = false
  let prompted = false
  const startedAt = Date.now()
  const expiry = Date.parse(offer.expiresAt)
  while (Date.now() < expiry) {
    const pending = await listPending(runtime).catch(() => [])
    for (const request of pending) {
      if (Date.parse(request.createdAt) < startedAt - 1000 || request.status !== "pending") continue
      if (prompted) continue
      prompted = true
      if (!autoYes) {
        if (!isInteractive()) {
          throw new OcxError("pair-confirm", "pairing requires an interactive terminal or --yes", 2)
        }
        const ok = await confirm(
          `Approve ${request.deviceName} (${request.platform}) from ${request.address ?? "unknown address"}?`,
          false,
        )
        if (!ok) {
          await rejectPairing(runtime, request.id)
          line("Pairing rejected.")
          return
        }
      }
      const result = await approvePairing(runtime, request.id)
      approved = true
      if (json) printJson({ paired: true, device: result.device, address: offer.publicUrl })
      else {
        heading("Device paired")
        field("Name", result.device.name)
        field("Device ID", result.device.id)
        field("Platform", result.device.platform)
        field("Scopes", result.device.scopes.join(", "))
        field("Expires", result.device.expiresAt)
      }
      return
    }
    await Bun.sleep(500)
  }
  if (!approved) throw new OcxError("pair-expired", "pairing expired before a device requested approval", 1)
}

export const statusHandler = ocxHandler(Ocx.remote.commands.status, async (input) => {
  const report = await status(resolvePaths())
  if (input.json) return printJson(report)
  heading("OCX Remote")
  field("State", report.running ? color.green("running") : "stopped")
  field("Mode", report.mode)
  field("Address", report.publicUrl ?? "not assigned")
  if (report.tunnelUrl) field("Tunnel", report.tunnelUrl)
  field("Upstream", report.upstream ?? "not connected")
  field("Devices", String(report.devices.length))
  field("Pending", String(report.pending.length))
  if (report.serverFingerprint) field("Fingerprint", report.serverFingerprint)
  if (!report.running) line('Start with "ocx remote start".')
})

export const start = ocxHandler(Ocx.remote.commands.start, async (input) => {
  const paths = resolvePaths()
  const host = optional(input.host)
  let config = await readConfig(paths)
  if (host) {
    config = { ...config, host }
    await writeConfig(paths, config)
  }
  if (config.mode === "disabled") config = await enablePrivate(paths, host)
  if (config.mode === "private" && host) config = await enablePrivate(paths, host)
  const existing = await liveRuntime(paths)
  if (existing) {
    if (input.json) return printJson(await status(paths))
    line(`OCX Remote is already running at ${existing.publicUrl ?? "a local address"}.`)
    return
  }
  await spawnCompanion(paths)
  if (config.mode === "tunnel") await waitForTunnel(paths)
  const report = await status(paths)
  if (input.json) return printJson(report)
  heading("OCX Remote started")
  field("Address", report.publicUrl ?? "not assigned")
  if (report.tunnelUrl) field("Tunnel", report.tunnelUrl)
  field("Upstream", report.upstream ?? "unknown")
  field("Devices", String(report.devices.length))
  if (report.publicUrl?.includes("127.0.0.1")) {
    line(color.yellow("Loopback only. For a phone, configure a Tailscale address or use `ocx remote pair --remote`."))
  }
})

export const serve = ocxHandler(Ocx.remote.commands.serve, async () => {
  await startForeground(resolvePaths())
})

export const stop = ocxHandler(Ocx.remote.commands.stop, async (input) => {
  const paths = resolvePaths()
  const config = await readConfig(paths)
  const result = await stopCompanion(paths)
  await writeConfig(paths, { ...config, mode: "disabled", tunnel: { ...config.tunnel, enabled: false } })
  if (input.json) return printJson({ ...result, mode: "disabled" })
  line(result.stopped ? "OCX Remote stopped; remote requests and pairings are closed." : "OCX Remote was not running.")
})

export const pair = ocxHandler(Ocx.remote.commands.pair, async (input) => {
  const paths = resolvePaths()
  const host = optional(input.host)
  let config = await readConfig(paths)
  if (!config.pairingEnabled) throw new OcxError("pairing-disabled", "New device pairing is disabled. Enable it with `ocx remote config --set pairing=on`.", 2)
  if (input.remote) {
    if (!config.tunnel.enabled) {
      const warning = [
        "This enables the secure OpenTunnel route for OCX Remote.",
        "The OpenTunnel relay carries encrypted TLS traffic and can see connection metadata, but terminates TLS in this OCX process.",
        "The OpenCode server itself is not exposed; only the authenticated OCX Remote companion is reachable.",
      ].join("\n")
      if (!input.yes && !isInteractive()) {
        throw new OcxError("remote-consent", `${warning}\nRun interactively or pass --yes to continue.`, 2)
      }
      line(color.yellow(warning))
      if (!input.yes && !(await confirm("Enable the secure remote tunnel?", false))) {
        throw new OcxError("remote-cancelled", "remote tunnel was not enabled", 1)
      }
    }
    config = await enableTunnel(paths)
    await stopCompanion(paths)
  } else if (host) {
    config = await enablePrivate(paths, host)
    await stopCompanion(paths)
  } else if (config.mode === "disabled") {
    config = await enablePrivate(paths)
  }
  if (config.mode === "private" && !host && !input.remote) {
    const binding = resolveBind(config)
    if (!binding.reachable) {
      line(color.yellow("No private-network address was detected. This pairing would be loopback-only."))
      line("A phone cannot reach 127.0.0.1. Use `--host <tailscale-or-lan-address>` or enable the secure tunnel.")
      if (isInteractive() && !input.yes && (await confirm("Enable the secure OpenTunnel route now so the phone can connect?", false))) {
        config = await enableTunnel(paths)
        await stopCompanion(paths)
      }
    }
  }
  let runtime = await spawnCompanion(paths)
  if (config.mode === "tunnel") runtime = await waitForTunnel(paths)
  const offer = await createPairingOffer(paths, runtime)
  if (!offer.publicUrl || offer.publicUrl.includes("127.0.0.1")) {
    line(color.yellow("The companion has no reachable address. Restart with a Tailscale interface or use --remote."))
  }
  const publicKey = runtime.serverFingerprint
  const health = await fetch(`${offer.publicUrl.replace(/\/+$/, "")}/v1/health`, { signal: AbortSignal.timeout(4000) })
    .then((response) => response.json())
    .catch(() => undefined)
  const identity =
    health && typeof health === "object" && "serverFingerprint" in health && typeof health.serverFingerprint === "string"
      ? {
          serverFingerprint: health.serverFingerprint,
          publicKey: "publicKey" in health && typeof health.publicKey === "string" ? health.publicKey : undefined,
        }
      : undefined
  const payload = printPairing({
    code: offer.code,
    displayCode: offer.displayCode,
    expiresAt: offer.expiresAt,
    publicUrl: offer.publicUrl,
    fingerprint: identity?.serverFingerprint ?? publicKey,
    publicKey: identity?.publicKey,
  }, paths)
  if (input.json) printJson({ pairing: { ...offer, qr: payload } })
  await waitForPairing(paths, runtime, offer, input.yes, input.json)
})

export const devices = ocxHandler(Ocx.remote.commands.devices, async (input) => {
  const report = await status(resolvePaths())
  const list = report.devices
  if (input.json) return printJson({ devices: list })
  heading("Paired devices")
  if (!list.length) {
    line("No devices paired.")
    return
  }
  for (const device of list) {
    line(
      [
        device.name.padEnd(24),
        device.id,
        device.platform.padEnd(10),
        device.revokedAt ? color.red("revoked") : color.green("active"),
        `last seen ${device.lastSeenAt ?? "never"}`,
      ].join("  "),
    )
  }
})

export const rename = ocxHandler(Ocx.remote.commands.devices.commands.rename, async (input) => {
  const result = await renameDevice(resolvePaths(), input.id, input.name)
  if (input.json) return printJson(result)
  line(`Renamed ${result.device.id} to ${result.device.name}.`)
})

export const revokeAll = ocxHandler(Ocx.remote.commands.devices.commands["revoke-all"], async (input) => {
  if (!input.yes) {
    if (!isInteractive()) throw new OcxError("revoke-confirm", "pass --yes to revoke all devices", 2)
    if (!(await confirm("Revoke every paired device? All phones lose access immediately.", false))) return
  }
  const result = await revokeAllDevices(resolvePaths())
  if (input.json) return printJson(result)
  line(`Revoked ${result.revoked} device(s).`)
})

export const revoke = ocxHandler(Ocx.remote.commands.devices.commands.revoke, async (input) => {
  if (!input.yes) {
    if (!isInteractive()) throw new OcxError("revoke-confirm", "pass --yes to revoke a device remotely", 2)
    if (!(await confirm(`Revoke device ${input.id}? It will lose access immediately.`, false))) return
  }
  const result = await revokeDevice(resolvePaths(), input.id)
  if (input.json) return printJson(result)
  line(`Revoked ${result.device.name} (${result.device.id}).`)
})

export const logs = ocxHandler(Ocx.remote.commands.logs, async (input) => {
  const events = readRemoteLog(resolvePaths(), input.limit)
  if (input.json) return printJson({ events })
  for (const event of events) line(JSON.stringify(event))
})

export const configHandler = ocxHandler(Ocx.remote.commands.config, async (input) => {
  const paths = resolvePaths()
  let config = await readConfig(paths)
  const changes = input.set ?? []
  if (changes.length > 0) {
    let next: RemoteConfig = { ...config, policy: { ...config.policy, scopes: [...config.policy.scopes], allowedProjects: [...config.policy.allowedProjects] }, tunnel: { ...config.tunnel } }
    for (const change of changes) {
      const index = change.indexOf("=")
      if (index <= 0) throw new OcxError("config-usage", `invalid --set value: ${change}`, 2)
      const key = change.slice(0, index)
      const value = change.slice(index + 1)
      switch (key) {
        case "mode":
          if (!["private", "tunnel", "disabled"].includes(value)) throw new OcxError("config-usage", "mode must be private, tunnel or disabled", 2)
          next = { ...next, mode: value as RemoteConfig["mode"] }
          break
        case "host":
          if (!value) throw new OcxError("config-usage", "host cannot be empty", 2)
          next = { ...next, host: value }
          break
        case "port": {
          const port = Number(value)
          if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new OcxError("config-usage", "port must be 1-65535", 2)
          next = { ...next, port }
          break
        }
        case "pairing-ttl": {
          const ttl = Number(value)
          if (!Number.isInteger(ttl) || ttl < 60 || ttl > 900) throw new OcxError("config-usage", "pairing-ttl must be 60-900 seconds", 2)
          next = { ...next, pairingTtlSeconds: ttl }
          break
        }
        case "device-ttl": {
          const ttl = Number(value)
          if (!Number.isInteger(ttl) || ttl < 1 || ttl > 3650) throw new OcxError("config-usage", "device-ttl must be 1-3650 days", 2)
          next = { ...next, policy: { ...next.policy, deviceTtlDays: ttl } }
          break
        }
        case "pairing":
          if (value !== "on" && value !== "off") throw new OcxError("config-usage", "pairing must be on or off", 2)
          next = { ...next, pairingEnabled: value === "on" }
          break
        case "scopes": {
          if (value.includes("terminal")) throw new OcxError("config-usage", "terminal is not exposed in this release", 2)
          const scopes = value.split(",").map((item) => item.trim()).filter(Boolean) as Scope[]
          if (scopes.some((scope) => !ALL_SCOPES.includes(scope))) throw new OcxError("config-usage", "unknown scope", 2)
          next = { ...next, policy: { ...next.policy, scopes } }
          break
        }
        case "allow-project":
          if (!value) throw new OcxError("config-usage", "allow-project needs a project ID", 2)
          next = { ...next, policy: { ...next.policy, allowedProjects: [...next.policy.allowedProjects, value] } }
          break
        case "clear-projects":
          next = { ...next, policy: { ...next.policy, allowedProjects: [] } }
          break
        case "filesystem":
          if (value !== "project" && value !== "host") throw new OcxError("config-usage", "filesystem must be project or host", 2)
          if (value === "host" && !input.yes) {
            if (!isInteractive()) throw new OcxError("filesystem-consent", "pass --yes to expose every local filesystem root to paired devices", 2)
            const ok = await confirm(
              "Expose every local filesystem root to paired devices?\nA device with the files scope will be able to read and create folders anywhere this user can access.",
              false,
            )
            if (!ok) return
          }
          next = { ...next, policy: { ...next.policy, filesystem: value } }
          break
        case "tunnel":
          if (value !== "on" && value !== "off") throw new OcxError("config-usage", "tunnel must be on or off", 2)
          if (value === "on" && !input.yes) {
            if (!isInteractive()) throw new OcxError("remote-consent", "pass --yes to enable the remote tunnel", 2)
            if (!(await confirm("Enable the secure OpenTunnel route for the companion?", false))) return
          }
          next = { ...next, mode: value === "on" ? "tunnel" : next.mode, host: value === "on" ? "127.0.0.1" : next.host, tunnel: { ...next.tunnel, enabled: value === "on", consentAt: value === "on" ? next.tunnel.consentAt ?? new Date().toISOString() : next.tunnel.consentAt } }
          break
        default:
          throw new OcxError("config-usage", `unknown config key: ${key}`, 2)
      }
    }
    await updateConfig(paths, () => next)
    config = await readConfig(paths)
    const runtime = await liveRuntime(paths)
    if (runtime) await adminRequest(runtime, "/v1/admin/config/reload", { method: "POST" }).catch(() => undefined)
  }
  if (input.json) return printJson(config)
  heading("OCX Remote configuration")
  field("Mode", config.mode)
  field("Host", config.host)
  field("Port", String(config.port))
  field("Pairing", config.pairingEnabled ? "enabled" : "disabled")
  field("Tunnel", config.tunnel.enabled ? config.tunnel.route : "disabled")
  field("Scopes", config.policy.scopes.join(", "))
  field("Allowed projects", config.policy.allowedProjects.length ? config.policy.allowedProjects.join(", ") : "all")
  field("Filesystem", config.policy.filesystem)
  field("Device TTL", `${config.policy.deviceTtlDays} days`)
  field("Pairing TTL", `${config.pairingTtlSeconds}s`)
})

export const doctor = ocxHandler(Ocx.remote.commands.doctor, async (input) => {
  const paths = resolvePaths()
  const config = await readConfig(paths)
  const runtime = await liveRuntime(paths)
  const upstream = await discoverUpstream(paths, false)
  const privateAddress = detectPrivateAddress()
  const checks: Array<{ check: string; status: "ok" | "warn" | "error"; detail: string }> = []
  checks.push({
    check: "OpenCode service",
    status: upstream ? "ok" : "error",
    detail: upstream ? `${upstream.url} (${upstream.version ?? "unknown"})` : 'not discoverable; run "ocx service start"',
  })
  checks.push({
    check: "Remote companion",
    status: runtime ? "ok" : "warn",
    detail: runtime ? `pid ${runtime.pid}, ${runtime.publicUrl ?? "no public URL"}` : "not running",
  })
  checks.push({
    check: "Pairing TTL",
    status: config.pairingTtlSeconds >= 60 && config.pairingTtlSeconds <= 900 ? "ok" : "error",
    detail: `${config.pairingTtlSeconds}s (single-use)`,
  })
  checks.push({
    check: "Private route",
    status: privateAddress ? "ok" : "warn",
    detail: privateAddress ?? "no Tailscale CGNAT address detected; use tunnel mode or set a host",
  })
  checks.push({
    check: "Tunnel consent",
    status: config.tunnel.enabled ? (config.tunnel.consentAt ? "ok" : "error") : "ok",
    detail: config.tunnel.enabled ? `${config.tunnel.route} (${config.tunnel.consentAt ?? "no consent record"})` : "not enabled",
  })
  checks.push({
    check: "Device store",
    status: "ok",
    detail: `${offlineDevices(paths).length} device(s), mode 0600`,
  })
  if (input.json) {
    printJson({ checks, config: { ...config, tunnel: { ...config.tunnel, route: config.tunnel.enabled ? config.tunnel.route : undefined } } })
  } else {
    heading("OCX Remote doctor")
    for (const check of checks) {
      line(`${check.status === "ok" ? color.green("ok") : check.status === "warn" ? color.yellow("warn") : color.red("error")}  ${check.check}: ${check.detail}`)
    }
  }
  if (checks.some((check) => check.status === "error")) process.exitCode = 1
})

