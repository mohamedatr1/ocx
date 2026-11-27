import { create, type OpenTunnelConnection, type OpenTunnelPromiseClient } from "@opentunnel/client"

export type TunnelHandle = {
  url: string
  close: () => Promise<void>
}

/**
 * Expose one loopback target through the maintained OpenTunnel client used by
 * the pinned OpenCode service. The relay is a blind TLS bridge: the certificate
 * private key and plaintext HTTP stay in this process.
 */
export async function openTunnel(input: {
  route: string
  target: string
  onURL?: (url: string | undefined) => void
  signal?: AbortSignal
}): Promise<TunnelHandle> {
  const client: OpenTunnelPromiseClient = create()
  let connection: OpenTunnelConnection | undefined
  try {
    connection = await client.tunnel.connect({
      routes: { [input.route]: input.target },
      signal: input.signal,
      onRouteConflict: "fail",
    })
    const url = connection.urls[input.route]
    if (!url) throw new Error("OpenTunnel returned no URL for the OCX Remote route")
    input.onURL?.(url)
    return {
      url,
      close: async () => {
        input.onURL?.(undefined)
        await connection?.close()
        await client.dispose()
      },
    }
  } catch (error) {
    await connection?.close().catch(() => {})
    await client.dispose().catch(() => {})
    throw error
  }
}
