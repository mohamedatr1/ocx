import { expect, test } from "bun:test"
import { HttpAgentAdapter } from "./http-agent.js"

test("runs a generic HTTP/SSE agent and propagates cancellation", async () => {
  let interrupted = false
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      if (request.method === "POST" && url.pathname === "/sessions") {
        const body = await request.json() as { task: string }
        expect(body.task).toBe("fix tests")
        return Response.json({ id: "session-1" })
      }
      if (url.pathname === "/sessions/session-1/events") {
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('data: {"type":"text","text":"working"}\n\n'))
              controller.enqueue(new TextEncoder().encode('data: {"type":"done","outcome":"succeeded"}\n\n'))
              controller.close()
            },
          }),
          { headers: { "content-type": "text/event-stream" } },
        )
      }
      if (url.pathname === "/sessions/session-1/interrupt") {
        interrupted = true
        return Response.json({ interrupted: true })
      }
      if (url.pathname === "/sessions/session-1/close") return Response.json({ ok: true })
      return new Response("not found", { status: 404 })
    },
  })
  try {
    const adapter = new HttpAgentAdapter({ baseUrl: `http://127.0.0.1:${server.port}` })
    const session = await adapter.start({ task: "fix tests", directory: process.cwd() })
    const events = []
    for await (const event of session.events()) events.push(event)
    expect(events).toEqual([{ type: "text", text: "working" }, { type: "done", outcome: "succeeded" }])
    expect(await session.interrupt()).toBe(true)
    expect(interrupted).toBe(true)
    await session.close()
  } finally {
    server.stop(true)
  }
})

test("rejects a non-2xx start response", async () => {
  const adapter = new HttpAgentAdapter({ baseUrl: "http://127.0.0.1:1", fetch: async () => new Response("no", { status: 503 }) })
  await expect(adapter.start({ task: "x", directory: "." })).rejects.toThrow(/503/)
})
