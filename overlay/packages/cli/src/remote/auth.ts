import crypto from "node:crypto"
import { normalizePairingCode } from "./store"

export const PAIR_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
export const PAIR_CODE_LENGTH = 12
export const MAX_CLOCK_SKEW_MS = 120_000

export function createPairingCode(size = PAIR_CODE_LENGTH) {
  const bytes = crypto.randomBytes(size)
  let code = ""
  for (const byte of bytes) code += PAIR_CODE_ALPHABET[byte % PAIR_CODE_ALPHABET.length]
  return code
}

export function pairingCodeMatches(input: string, expected: string) {
  return normalizePairingCode(input) === normalizePairingCode(expected)
}

export function devicePublicKey(value: string) {
  const trimmed = value.trim()
  const pem = trimmed.includes("BEGIN PUBLIC KEY")
    ? trimmed
    : `-----BEGIN PUBLIC KEY-----\n${trimmed.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END PUBLIC KEY-----\n`
  let key: crypto.KeyObject
  try {
    key = crypto.createPublicKey(pem)
  } catch {
    throw new Error("Device public key is not a valid SubjectPublicKeyInfo key")
  }
  const details = key.asymmetricKeyDetails
  if (key.asymmetricKeyType !== "ec" || details?.namedCurve !== "prime256v1") {
    throw new Error("Device public key must be an ECDSA P-256 key")
  }
  return { key, spki: key.export({ format: "der", type: "spki" }).toString("base64") }
}

export type SignedHeaders = {
  deviceID: string
  timestamp: string
  nonce: string
  signature: string
}

export function signableRequest(method: string, pathWithQuery: string, body: Uint8Array, timestamp: string, nonce: string) {
  const bodyHash = crypto.createHash("sha256").update(body).digest("hex")
  return `OCX1\n${method.toUpperCase()}\n${pathWithQuery}\n${timestamp}\n${nonce}\n${bodyHash}`
}

export function checkSignedEnvelope(
  input: { timestamp: string; nonce: string; signature: string },
  now = Date.now(),
  notBefore = 0,
) {
  const timestamp = Number(input.timestamp)
  if (!Number.isSafeInteger(timestamp) || Math.abs(now - timestamp) > MAX_CLOCK_SKEW_MS) {
    return { ok: false as const, reason: "stale" as const }
  }
  // A request signed before the companion started cannot be trusted after a
  // restart even though the in-memory nonce cache is empty; legitimate clients
  // retry with a fresh timestamp (a clock behind by N seconds recovers within N
  // seconds of startup).
  if (notBefore > 0 && timestamp < notBefore) return { ok: false as const, reason: "before-start" as const }
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(input.nonce)) return { ok: false as const, reason: "nonce" as const }
  if (!/^[A-Za-z0-9+/=]{40,200}$/.test(input.signature)) return { ok: false as const, reason: "signature" as const }
  return { ok: true as const }
}

export function verifyRequestSignature(input: {
  method: string
  pathWithQuery: string
  body: Uint8Array
  timestamp: string
  nonce: string
  signature: string
  publicKey: string
  notBefore?: number
}) {
  const envelope = checkSignedEnvelope(
    { timestamp: input.timestamp, nonce: input.nonce, signature: input.signature },
    Date.now(),
    input.notBefore ?? 0,
  )
  if (!envelope.ok) return envelope
  const canonical = signableRequest(input.method, input.pathWithQuery, input.body, input.timestamp, input.nonce)
  try {
    const key = devicePublicKey(input.publicKey).key
    const ok = crypto.verify("sha256", Buffer.from(canonical), key, Buffer.from(input.signature, "base64"))
    return ok ? ({ ok: true as const } as const) : ({ ok: false as const, reason: "signature" } as const)
  } catch {
    return { ok: false as const, reason: "signature" }
  }
}

export function signServerValue(privateKey: crypto.KeyObject, value: string) {
  return crypto.sign("sha256", Buffer.from(value), privateKey).toString("base64")
}

export function verifyServerValue(publicKey: string | crypto.KeyObject, value: string, signature: string) {
  try {
    const key = typeof publicKey === "string" ? crypto.createPublicKey(publicKey) : publicKey
    return crypto.verify("sha256", Buffer.from(value), key, Buffer.from(signature, "base64"))
  } catch {
    return false
  }
}

export function pairingProof(input: {
  code: string
  deviceID: string
  devicePublicKey: string
  timestamp: number
}) {
  return `OCX-PAIR1\n${input.code}\n${input.deviceID}\n${input.devicePublicKey}\n${input.timestamp}`
}

export function parseSignedHeaders(headers: Headers): SignedHeaders | { error: string } {
  const deviceID = headers.get("x-ocx-device")
  const timestamp = headers.get("x-ocx-timestamp")
  const nonce = headers.get("x-ocx-nonce")
  const signature = headers.get("x-ocx-signature")
  if (!deviceID || !timestamp || !nonce || !signature) return { error: "Missing device authentication headers" }
  return { deviceID, timestamp, nonce, signature }
}

export class NonceCache {
  private seen = new Map<string, number>()
  constructor(
    private readonly ttlMs = MAX_CLOCK_SKEW_MS * 2,
    private readonly max = 10_000,
  ) {}

  accept(deviceID: string, nonce: string, now = Date.now()) {
    this.prune(now)
    const key = `${deviceID}:${nonce}`
    if (this.seen.has(key)) return false
    if (this.seen.size >= this.max) this.seen.delete(this.seen.keys().next().value as string)
    this.seen.set(key, now + this.ttlMs)
    return true
  }

  private prune(now: number) {
    for (const [key, expires] of this.seen) {
      if (expires > now) break
      this.seen.delete(key)
    }
  }
}
