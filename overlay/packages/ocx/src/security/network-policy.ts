import dns from "node:dns/promises"
import net from "node:net"
import { pinnedRequest } from "./network-pinned.js"

export class NetworkPolicyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "NetworkPolicyError"
  }
}

export type ResolvedAddress = { address: string; family: number }
export type ResolveHost = (host: string) => Promise<ResolvedAddress[]>

const BLOCKED_NAMES = /^(?:localhost|.*\.localhost|.*\.local|metadata\.google\.internal|metadata\.azure\.internal)$/i

export function isPrivateAddress(address: string): boolean {
  const family = net.isIP(address)
  if (family === 4) return isPrivateIPv4(address)
  if (family === 6) return isPrivateIPv6(address)
  return true
}

function isPrivateIPv4(address: string): boolean {
  const parts = address.split(".").map(Number)
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true
  const [a, b] = parts as [number, number]
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51) ||
    (a === 203 && b === 0)
}

function isPrivateIPv6(address: string): boolean {
  const value = address.toLowerCase().split("%")[0]!
  if (value === "::" || value === "::1") return true
  if (value.startsWith("fc") || value.startsWith("fd")) return true
  if (/^fe[89ab]/.test(value)) return true
  if (value.startsWith("ff")) return true
  if (value.startsWith("2001:db8")) return true
  if (value.startsWith("::ffff:")) {
    const mapped = value.slice("::ffff:".length)
    return net.isIP(mapped) === 4 ? isPrivateIPv4(mapped) : true
  }
  return false
}

export type SafeTarget = { readonly url: URL; readonly addresses: readonly ResolvedAddress[] }

export async function safeTarget(
  raw: string | URL,
  options: { readonly resolve?: ResolveHost; readonly allowPrivate?: boolean; readonly allowedHosts?: readonly string[] } = {},
): Promise<SafeTarget> {
  let url: URL
  try { url = raw instanceof URL ? new URL(raw.toString()) : new URL(raw) } catch { throw new NetworkPolicyError("invalid URL") }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new NetworkPolicyError("only HTTP(S) URLs are allowed")
  if (url.username || url.password) throw new NetworkPolicyError("URL credentials are not allowed")
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase()
  if (!host || BLOCKED_NAMES.test(host)) throw new NetworkPolicyError(`blocked host: ${host || "(empty)"}`)
  if (options.allowedHosts && !options.allowedHosts.includes(host)) throw new NetworkPolicyError(`host is not allowlisted: ${host}`)
  const literal = net.isIP(host)
  const addresses = literal ? [{ address: host, family: literal }] : await (options.resolve ?? resolveHost)(host)
  if (addresses.length === 0) throw new NetworkPolicyError(`could not resolve host: ${host}`)
  if (!options.allowPrivate) {
    for (const entry of addresses) if (isPrivateAddress(entry.address)) throw new NetworkPolicyError(`private or reserved address blocked: ${entry.address}`)
  }
  return { url, addresses }
}

export async function assertSafeTarget(raw: string | URL, options: Parameters<typeof safeTarget>[1] = {}) {
  return (await safeTarget(raw, options)).url
}

async function resolveHost(host: string) {
  const values = await dns.lookup(host, { all: true, verbatim: true })
  return values.map((entry) => ({ address: entry.address, family: entry.family }))
}

export type SafeFetchResult = { readonly response: Response; readonly url: URL; readonly redirects: number }

/** Fetch with manual redirect validation and a validated-address socket pin. */
export async function safeFetch(
  raw: string | URL,
  init: RequestInit = {},
  options: {
    readonly fetchImpl?: (input: URL, init: RequestInit) => Promise<Response>
    readonly resolve?: ResolveHost
    readonly maxRedirects?: number
    readonly allowPrivate?: boolean
    readonly allowedHosts?: readonly string[]
    readonly proxyEnvironment?: NodeJS.ProcessEnv
  } = {},
): Promise<SafeFetchResult> {
  const fetchImpl = options.fetchImpl
  if (!fetchImpl) {
    const env = options.proxyEnvironment ?? process.env
    if (env.HTTP_PROXY || env.HTTPS_PROXY || env.ALL_PROXY || env.http_proxy || env.https_proxy || env.all_proxy) {
      throw new NetworkPolicyError("proxy egress is not supported by the pinned direct-connection policy")
    }
  }
  const maxRedirects = options.maxRedirects ?? 5
  let current = raw instanceof URL ? new URL(raw.toString()) : new URL(raw)
  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    const target = await safeTarget(current, options)
    const response = fetchImpl
      ? await fetchImpl(target.url, { ...init, redirect: "manual" })
      : await pinnedRequest(target.url, target.addresses, { ...init, redirect: "manual" })
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location")
      if (!location) throw new NetworkPolicyError("redirect without a location")
      current = new URL(location, target.url)
      continue
    }
    if (response.url) {
      const final = new URL(response.url)
      await assertSafeTarget(final, options)
    }
    return { response, url: target.url, redirects }
  }
  throw new NetworkPolicyError(`too many redirects (max ${maxRedirects})`)
}
