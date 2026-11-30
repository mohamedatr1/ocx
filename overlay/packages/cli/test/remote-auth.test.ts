import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { readFileNoFollow } from "../src/remote/server"
import { describe, expect, test } from "bun:test"
import crypto from "node:crypto"
import {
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
import { deviceActive, displayPairingCode, normalizePairingCode, validateConfig, defaultConfig } from "../src/remote/store"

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
