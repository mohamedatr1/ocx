import http from "node:http"
import https from "node:https"
import { Readable } from "node:stream"
import type { ResolvedAddress } from "./network-policy.js"

/**
 * Issue an HTTP(S) request to an already-validated address while preserving the
 * URL hostname for Host and TLS SNI. This eliminates the DNS lookup between
 * policy validation and socket connection.
 */
export function pinnedRequest(
  url: URL,
  addresses: readonly ResolvedAddress[],
  init: RequestInit = {},
  options: { readonly timeoutMs?: number } = {},
): Promise<Response> {
  const selected = addresses[0]
  if (!selected) return Promise.reject(new Error("pinned request has no validated address"))
  const transport = url.protocol === "https:" ? https : http
  const headers = new Headers(init.headers)
  const signal = init.signal ?? undefined
  const body = init.body
  if (body !== undefined && body !== null && typeof body !== "string" && !(body instanceof Uint8Array)) {
    return Promise.reject(new Error("pinned request supports string or Uint8Array bodies only"))
  }
  return new Promise<Response>((resolve, reject) => {
    const request = transport.request({
      protocol: url.protocol,
      hostname: url.hostname.replace(/^\[|\]$/g, ""),
      port: url.port || (url.protocol === "https:" ? 443 : 80),
      path: `${url.pathname}${url.search}`,
      method: init.method ?? "GET",
      headers: Object.fromEntries(headers),
      servername: url.hostname.replace(/^\[|\]$/g, ""),
      signal,
      agent: false,
      lookup: (_hostname: string, lookupOptions: any, callback: any) => {
        if (lookupOptions?.all) callback(null, addresses)
        else callback(null, selected.address, selected.family)
      },
    }, (response) => {
      response.on("error", reject)
      const status = response.statusCode ?? 0
      const noBody = status === 204 || status === 205 || status === 304
      const stream = noBody ? null : Readable.toWeb(response) as unknown as ReadableStream<Uint8Array>
      const responseHeaders = new Headers()
      for (const [key, value] of Object.entries(response.headers)) {
        if (Array.isArray(value)) for (const item of value) responseHeaders.append(key, item)
        else if (value !== undefined) responseHeaders.set(key, value)
      }
      resolve(new Response(stream, { status, statusText: response.statusMessage, headers: responseHeaders }))
    })
    request.on("error", reject)
    request.setTimeout(options.timeoutMs ?? 30_000, () => request.destroy(new Error("network request timed out")))
    if (body !== undefined && body !== null) request.write(body)
    request.end()
  })
}
