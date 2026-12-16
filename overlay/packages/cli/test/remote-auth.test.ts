import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createCompanion, isSensitiveHostPath, RateLimiter, readFileNoFollow } from "../src/remote/server"
import { describe, expect, test } from "bun:test"
import crypto from "node:crypto"
import {
  checkSignedEnvelope,
  createPairingCode,
  devicePublicKey,
  NonceCache,
  pairingCodeMatches,
  pairingProof,
  signableRequest,
  signServerValue,
  verifyRequestSignature,
  verifyServerValue,
} from "../src/remote/auth"
import { deviceActive, detectPrivateAddress, detectPrivateAddresses, displayPairingCode, isLoopbackURL, normalizePairingCode, validateConfig, defaultConfig, remotePaths, sensitiveScopes, writeConfig } from "../src/remote/store"
import { Upstream } from "../src/remote/upstream"
import { writePairingPage } from "../src/remote/pairing-page"
import { resolvePaths } from "@opencode/ocx/paths"

function device() {
  const pair = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" })
  return {
    privateKey: pair.privateKey,
    publicKey: pair.publicKey.export({ format: "der", type: "spki" }).toString("base64"),
  }
}

function sign(key: crypto.KeyObject, canonical: string) {
  return crypto.sign("sha256", Buffer.from(canonical), key).toString("base64")
}

describe("OCX Remote device authentication", () => {
  test("accepts a valid ECDSA P-256 request and rejects tampering", () => {
    const key = device()
    const timestamp = String(Date.now())
    const nonce = crypto.randomUUID()
    const body = Buffer.from(JSON.stringify({ text: "hello" }))
    const canonical = signableRequest("POST", "/v1/projects/p/sessions/s/prompt", body, timestamp, nonce)
    const signature = sign(key.privateKey, canonical)
    expect(
      verifyRequestSignature({
        method: "POST",
        pathWithQuery: "/v1/projects/p/sessions/s/prompt",
        body,
        timestamp,
        nonce,
        signature,
        publicKey: key.publicKey,
      }),
    ).toEqual({ ok: true })
    expect(
      verifyRequestSignature({
        method: "POST",
        pathWithQuery: "/v1/projects/p/sessions/s/prompt",
        body: Buffer.from("tampered"),
        timestamp,
        nonce,
        signature,
        publicKey: key.publicKey,
      }).ok,
    ).toBe(false)
    expect(
      verifyRequestSignature({
        method: "POST",
        pathWithQuery: "/v1/projects/p/sessions/s/prompt",
        body,
        timestamp,
        nonce,
        signature: sign(key.privateKey, canonical.replace("POST", "GET")),
        publicKey: key.publicKey,
      }).ok,
    ).toBe(false)
  })

  test("rejects stale timestamps and malformed keys", () => {
    const key = device()
    const timestamp = String(Date.now() - 5 * 60_000)
    const nonce = crypto.randomUUID()
    const body = new Uint8Array()
    const canonical = signableRequest("GET", "/v1/projects", body, timestamp, nonce)
    expect(
      verifyRequestSignature({
        method: "GET",
        pathWithQuery: "/v1/projects",
        body,
        timestamp,
        nonce,
        signature: sign(key.privateKey, canonical),
        publicKey: key.publicKey,
      }).reason,
    ).toBe("stale")
    expect(() => devicePublicKey("not-a-key")).toThrow()
  })

  test("rejects replayed nonces", () => {
    const cache = new NonceCache()
    expect(cache.accept("dev_1", "nonce")).toBe(true)
    expect(cache.accept("dev_1", "nonce")).toBe(false)
    expect(cache.accept("dev_2", "nonce")).toBe(true)
  })

  test("pairing codes are single-domain, displayable and case-insensitive", () => {
    const code = createPairingCode()
    expect(code).toMatch(/^[A-Z2-9]{12}$/)
    expect(displayPairingCode(code)).toContain("-")
    expect(pairingCodeMatches(code.toLowerCase(), code)).toBe(true)
    expect(normalizePairingCode(displayPairingCode(code))).toBe(code)
    expect(new Set(Array.from({ length: 50 }, createPairingCode)).size).toBe(50)
  })

  test("server identity proof binds code, device and public key", () => {
    const server = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" })
    const deviceKey = device()
    const proof = pairingProof({
      code: "ABCDEFGHJKLM",
      deviceID: "dev_test",
      devicePublicKey: deviceKey.publicKey,
      timestamp: 12345,
    })
    const signature = signServerValue(server.privateKey, proof)
    expect(verifyServerValue(server.publicKey, proof, signature)).toBe(true)
    expect(verifyServerValue(server.publicKey, proof.replace("dev_test", "dev_other"), signature)).toBe(false)
  })
})

describe("OCX Remote address detection", () => {
  test("prefers Tailscale and ignores virtual-only adapters", () => {
    const interfaces = {
      "vEthernet (WSL)": [{ address: "172.20.0.1", family: "IPv4", internal: false }],
      "Wi-Fi": [{ address: "192.168.1.20", family: "IPv4", internal: false }],
      Tailscale: [{ address: "100.101.2.3", family: "IPv4", internal: false }],
      Loopback: [{ address: "127.0.0.1", family: "IPv4", internal: true }],
    }
    expect(detectPrivateAddress(interfaces)).toBe("100.101.2.3")
    expect(detectPrivateAddresses(interfaces).map((item) => item.address)).toEqual([
      "100.101.2.3",
      "192.168.1.20",
      "172.20.0.1",
    ])
  })

  test("falls back to LAN and returns undefined without a private IPv4 address", () => {
    expect(detectPrivateAddress({ "Wi-Fi": [{ address: "10.1.2.3", family: "IPv4", internal: false }] })).toBe("10.1.2.3")
    expect(detectPrivateAddress({ eth0: [{ address: "8.8.8.8", family: "IPv4", internal: false }] })).toBeUndefined()
    expect(detectPrivateAddress({})).toBeUndefined()
    expect(isLoopbackURL("http://127.0.0.1:47831")).toBe(true)
    expect(isLoopbackURL("http://[::1]:47831")).toBe(true)
    expect(isLoopbackURL("http://localhost:47831")).toBe(true)
    expect(isLoopbackURL("https://ocx-example.opentunnel.xyz")).toBe(false)
    expect(isLoopbackURL("http://192.168.100.5:47831")).toBe(false)
    expect(isLoopbackURL("not a url")).toBe(false)
  })
})

describe("OCX Remote pairing page", () => {
  test("offers copy actions and escapes injected values", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-pair-page-"))
    const paths = resolvePaths({ OCX_HOME: root }, root)
    const file = writePairingPage(paths, "ocx://pair?v=1&u=https%3A%2F%2Fhost&c=ABCDEFGHJKLM&f=fp", {
      publicUrl: 'https://host"><script>alert(1)</script>',
      displayCode: "ABCD-EFGH-JKLM",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      fingerprint: "fp",
    })
    const html = fs.readFileSync(file, "utf8")
    expect(html).toContain("Copy pairing link")
    expect(html).toContain("Copy code")
    expect(html).toContain("Test connection")
    expect(html).not.toContain('"><script>alert(1)</script>')
    fs.rmSync(root, { recursive: true, force: true })
  })
})

describe("OCX Remote device lifecycle", () => {
  const base = {
    id: "dev_test",
    name: "Test device",
    platform: "test",
    publicKey: "unused",
    scopes: ["projects" as const],
    createdAt: new Date(0).toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  }
  test("rejects revoked and expired devices while accepting active ones", () => {
    expect(deviceActive(base)).toBe(true)
    expect(deviceActive({ ...base, revokedAt: new Date().toISOString() })).toBe(false)
    expect(deviceActive({ ...base, expiresAt: new Date(Date.now() - 1).toISOString() })).toBe(false)
    expect(deviceActive({ ...base, expiresAt: "not-a-date" })).toBe(false)
  })
})

describe("OCX Remote configuration", () => {
  test("defaults fail closed and exclude terminal", () => {
    const config = defaultConfig()
    expect(config.mode).toBe("private")
    expect(config.host).toBe("auto")
    expect(config.tunnel.enabled).toBe(false)
    expect(config.policy.scopes).not.toContain("terminal")
    expect(config.policy.scopes).not.toContain("commands")
    expect(config.policy.terminal).toBe(false)
    expect(config.pairingTtlSeconds).toBe(300)
  })

  test("rejects invalid modes, ports, scopes and pairing TTL", () => {
    const base = defaultConfig()
    expect(() => validateConfig({ ...base, mode: "public" } as never)).toThrow()
    expect(() => validateConfig({ ...base, port: 0 })).toThrow()
    expect(() => validateConfig({ ...base, pairingTtlSeconds: 10 })).toThrow()
    expect(() =>
      validateConfig({ ...base, policy: { ...base.policy, scopes: ["projects", "projects"] as never } }),
    ).toThrow()
  })
})


describe("host file preview safety", () => {
  test("reads a regular file and does not follow a symlink where supported", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-file-safe-"))
    try {
      const file = path.join(dir, "preview.txt")
      fs.writeFileSync(file, "preview")
      expect(readFileNoFollow(file).toString()).toBe("preview")
      const link = path.join(dir, "link.txt")
      try {
        fs.symlinkSync(file, link)
      } catch {
        return // Windows may require developer mode/admin for symlinks.
      }
      if (fs.constants.O_NOFOLLOW === undefined) return
      expect(() => readFileNoFollow(link)).toThrow()
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe("OCX Remote hardening", () => {
  test("rate limiter enforces a sliding window and per-key budgets", () => {
    const limiter = new RateLimiter(2, 1000)
    const base = 1_000_000
    expect(limiter.check("device-a", base)).toBe(true)
    expect(limiter.check("device-a", base + 10)).toBe(true)
    expect(limiter.check("device-a", base + 20)).toBe(false)
    expect(limiter.check("device-b", base + 20)).toBe(true)
    expect(limiter.check("device-a", base + 1011)).toBe(true)
  })

  test("default scopes carry no sensitive grants and sensitive scopes are identified", () => {
    const defaults = defaultConfig()
    expect(sensitiveScopes(defaults.policy.scopes)).toEqual([])
    expect(sensitiveScopes([...defaults.policy.scopes, "approvals", "commands"])).toEqual(["approvals", "commands"])
    expect(defaults.policy.filesystem).toBe("project")
  })

  test("rejects envelopes signed before the companion start instant", () => {
    const now = 2_000_000
    const valid = {
      timestamp: String(now - 100),
      nonce: "a".repeat(24),
      signature: "A".repeat(44),
    }
    expect(checkSignedEnvelope(valid, now, 0).ok).toBe(true)
    expect(checkSignedEnvelope(valid, now, now - 50)).toEqual({ ok: false, reason: "before-start" })
    expect(checkSignedEnvelope({ ...valid, timestamp: String(now - 10 * 60_000) }, now, 0)).toEqual({ ok: false, reason: "stale" })
  })

  test("host filesystem denylist protects engine/companion credential state", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-host-deny-"))
    try {
      const paths = resolvePaths({ ...process.env, OCX_HOME: root }, root)
      const upstreamState = path.join(paths.home, ".local", "state", "opencode")
      fs.mkdirSync(upstreamState, { recursive: true })
      const service = path.join(upstreamState, "service.json")
      fs.writeFileSync(service, "{}")
      const runtime = path.join(remotePaths(paths).state, "runtime.json")
      fs.mkdirSync(path.dirname(runtime), { recursive: true })
      fs.writeFileSync(runtime, "{}")
      const normal = path.join(root, "notes.txt")
      fs.writeFileSync(normal, "ok")
      expect(isSensitiveHostPath(paths, service)).toBe(true)
      expect(isSensitiveHostPath(paths, runtime)).toBe(true)
      expect(isSensitiveHostPath(paths, normal)).toBe(false)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  test("pairing disabled invalidates offers and blocks redemption and approval", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-remote-disable-pair-"))
    const paths = resolvePaths({ ...process.env, OCX_HOME: root }, root)
    const config = defaultConfig()
    config.mode = "private"
    config.host = "127.0.0.1"
    config.port = 47831
    const upstream = new Upstream({ url: "http://127.0.0.1:9", password: "unused", version: "2.4.3" })
    let companion: ReturnType<typeof createCompanion> | undefined
    try {
      companion = createCompanion({ paths, config, upstream, host: "127.0.0.1", port: 0, publicUrl: "http://127.0.0.1" })
      const base = `http://127.0.0.1:${companion.server.port}`
      const admin = `http://127.0.0.1:${companion.runtime.adminPort}`
      const adminHeaders = { authorization: `Bearer ${companion.runtime.adminToken}`, "content-type": "application/json" }
      const offer = (await (
        await fetch(`${admin}/v1/admin/pair`, { method: "POST", headers: adminHeaders })
      ).json()) as { code: string }
      await writeConfig(paths, { ...config, pairingEnabled: false })
      const reload = await fetch(`${admin}/v1/admin/config/reload`, { method: "POST", headers: adminHeaders })
      expect(reload.status).toBe(200)
      const keys = device()
      const redeem = await fetch(`${base}/v1/pair`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: offer.code,
          device: { name: "Disabled test", platform: "Android test", publicKey: keys.publicKey, appVersion: "test" },
        }),
      })
      expect(redeem.status).toBe(403)
      const redeemError = (await redeem.json()) as { error: { code: string } }
      expect(redeemError.error.code).toBe("pairing_disabled")
      const pending = (await (
        await fetch(`${admin}/v1/admin/pending`, { headers: adminHeaders })
      ).json()) as { pending: unknown[] }
      expect(pending.pending).toHaveLength(0)
    } finally {
      companion?.stop()
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  test("companion restart preserves devices but clears pending pairings with a clear error", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-remote-restart-"))
    const paths = resolvePaths({ ...process.env, OCX_HOME: root }, root)
    const config = defaultConfig()
    config.mode = "private"
    config.host = "127.0.0.1"
    config.port = 0
    const upstream = new Upstream({ url: "http://127.0.0.1:9", password: "unused", version: "2.4.3" })
    const options = { paths, config, upstream, host: "127.0.0.1", port: 0, publicUrl: "http://127.0.0.1" }
    let first: ReturnType<typeof createCompanion> | undefined
    let second: ReturnType<typeof createCompanion> | undefined
    try {
      first = createCompanion(options)
      const base = `http://127.0.0.1:${first.server.port}`
      const admin = `http://127.0.0.1:${first.runtime.adminPort}`
      const adminHeaders = { authorization: `Bearer ${first.runtime.adminToken}`, "content-type": "application/json" }
      const keys = device()
      const createOffer = async () => {
        const response = await fetch(`${admin}/v1/admin/pair`, { method: "POST", headers: adminHeaders })
        expect(response.status).toBe(200)
        return (await response.json()) as { code: string }
      }
      const submitPair = async (code: string) => {
        const response = await fetch(`${base}/v1/pair`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            code,
            device: { name: "Restart test phone", platform: "Android test", publicKey: keys.publicKey, appVersion: "test" },
          }),
        })
        expect(response.status).toBe(200)
        return (await response.json()) as { pairingId: string; pollToken: string; expiresAt: string }
      }

      // Device 1: approve fully so it is persisted in devices.json.
      const offer1 = await createOffer()
      const pairing1 = await submitPair(offer1.code)
      const pending1 = (await (
        await fetch(`${admin}/v1/admin/pending`, { headers: adminHeaders })
      ).json()) as { pending: Array<{ id: string }> }
      expect(pending1.pending).toHaveLength(1)
      const approved = (await (
        await fetch(`${admin}/v1/admin/pair/${pending1.pending[0]!.id}/approve`, { method: "POST", headers: adminHeaders })
      ).json()) as { device: { id: string } }
      const poll1Response = await fetch(`${base}/v1/pair/${pairing1.pairingId}?token=${encodeURIComponent(pairing1.pollToken)}`)
      const poll1 = (await poll1Response.json()) as { status: string }
      expect(poll1.status).toBe("approved")
      // Terminal results are delivered once; the poll token is then consumed.
      const poll1Replay = await fetch(`${base}/v1/pair/${pairing1.pairingId}?token=${encodeURIComponent(pairing1.pollToken)}`)
      expect(poll1Replay.status).toBe(404)

      // Capture a correctly signed request before restart to prove pre-restart
      // timestamps cannot be replayed after the nonce cache is cleared.
      const oldTimestamp = String(Date.now())
      const oldNonce = crypto.randomUUID()
      const oldCanonical = signableRequest("GET", "/v1/me", new Uint8Array(), oldTimestamp, oldNonce)
      const oldSignature = sign(keys.privateKey, oldCanonical)
      await Bun.sleep(15)

      // Device 2: leave a pending request across restart.
      const offer2 = await createOffer()
      const pairing2 = await submitPair(offer2.code)
      const pending2 = (await (
        await fetch(`${admin}/v1/admin/pending`, { headers: adminHeaders })
      ).json()) as { pending: Array<{ id: string }> }
      expect(pending2.pending).toHaveLength(1)

      first.stop()
      first = undefined

      second = createCompanion(options)
      const base2 = `http://127.0.0.1:${second.server.port}`
      const admin2 = `http://127.0.0.1:${second.runtime.adminPort}`
      const adminHeaders2 = { authorization: `Bearer ${second.runtime.adminToken}`, "content-type": "application/json" }

      // A captured pre-restart signed request is rejected even though its
      // timestamp is inside the ±120s skew window.
      const replayed = await fetch(`${base2}/v1/me`, {
        headers: {
          "x-ocx-device": approved.device.id,
          "x-ocx-timestamp": oldTimestamp,
          "x-ocx-nonce": oldNonce,
          "x-ocx-signature": oldSignature,
        },
      })
      expect(replayed.status).toBe(401)

      // Persisted device still authenticates with a fresh signed request.
      const timestamp = String(Date.now())
      const nonce = crypto.randomUUID()
      const canonical = signableRequest("GET", "/v1/me", new Uint8Array(), timestamp, nonce)
      const me = await fetch(`${base2}/v1/me`, {
        headers: {
          "x-ocx-device": approved.device.id,
          "x-ocx-timestamp": timestamp,
          "x-ocx-nonce": nonce,
          "x-ocx-signature": sign(keys.privateKey, canonical),
        },
      })
      expect(me.status).toBe(200)

      // In-memory pending pairings are intentionally dropped on restart.
      const afterRestartPending = (await (
        await fetch(`${admin2}/v1/admin/pending`, { headers: adminHeaders2 })
      ).json()) as { pending: unknown[] }
      expect(afterRestartPending.pending).toHaveLength(0)
      const pollAfterRestart = await fetch(
        `${base2}/v1/pair/${pairing2.pairingId}?token=${encodeURIComponent(pairing2.pollToken)}`,
      )
      expect(pollAfterRestart.status).toBe(404)
      const pollError = (await pollAfterRestart.json()) as { error: { code: string; message: string } }
      expect(pollError.error.code).toBe("pairing_expired")
      expect(pollError.error.message).toContain("restarted")
      expect(pairing2.expiresAt).toBeTruthy()
    } finally {
      first?.stop()
      second?.stop()
      fs.rmSync(root, { recursive: true, force: true })
    }
  })
})
