/**
 * Versioned OpenCode HTTP compatibility adapter.
 *
 * The remote companion must not grow a second, ad-hoc copy of upstream route
 * semantics. All JSON/raw/SSE calls pass through this class so an upstream
 * version change has one review point (and a fixture test target).
 */
import type { Upstream } from "./upstream"

export const REMOTE_UPSTREAM_API_VERSION = 1 as const

export class RemoteUpstreamApi {
  constructor(readonly upstream: Upstream) {}

  get version() {
    return this.upstream.endpoint.version
  }

  json<T>(pathname: string, input?: Parameters<Upstream["json"]>[1]) {
    return this.upstream.json<T>(pathname, input)
  }

  raw(pathname: string, input?: Parameters<Upstream["raw"]>[1]) {
    return this.upstream.raw(pathname, input)
  }

  stream(pathname: string, query: Record<string, string | undefined>) {
    return this.upstream.stream(pathname, query)
  }
}
