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

test("normalizes a transport timeout", async () => {
  const timeout = new Error("timed out")
  timeout.name = "TimeoutError"
  const adapter = new HttpAgentAdapter({ baseUrl: "http://x", fetch: async () => { throw timeout } })
  await expect(adapter.start({ task: "x", directory: "." })).rejects.toMatchObject({ kind: "timeout", retryable: true })
})

test("normalizes empty, malformed and rate-limited start responses", async () => {
  const empty = new HttpAgentAdapter({ baseUrl: "http://x", fetch: async () => new Response("", { status: 204 }) })
  await expect(empty.start({ task: "x", directory: "." })).rejects.toThrow(/204|no body/)
  const malformed = new HttpAgentAdapter({ baseUrl: "http://x", fetch: async () => new Response("{bad", { status: 200 }) })
  await expect(malformed.start({ task: "x", directory: "." })).rejects.toThrow(/malformed JSON/)
  const limited = new HttpAgentAdapter({ baseUrl: "http://x", fetch: async () => new Response("slow down", { status: 429, headers: { "retry-after": "1" } }) })
  await expect(limited.start({ task: "x", directory: "." })).rejects.toMatchObject({ kind: "rate-limit", retryAfterMs: 1_000 })
})

test("deduplicates replay and ignores out-of-order SSE sequence numbers", async () => {
  const frames = [
    'id: 1\ndata: {"type":"text","text":"a","seq":1}\n\n',
    'id: 1\ndata: {"type":"text","text":"a","seq":1}\n\n',
    'id: 3\ndata: {"type":"text","text":"c","seq":3}\n\n',
    'id: 2\ndata: {"type":"text","text":"b","seq":2}\n\n',
    'id: 4\ndata: {"type":"done","outcome":"succeeded","seq":4}\n\n',
  ]
  const server = Bun.serve({ port: 0, fetch(request) {
    const url = new URL(request.url)
    if (request.method === "POST" && url.pathname === "/sessions") return Response.json({ id: "s-dup" })
    if (url.pathname.endsWith("/events")) {
      return new Response(new ReadableStream({ start(controller) {
        const encoder = new TextEncoder()
        // Split frames across chunks to exercise partial buffering.
        const text = frames.join("")
        controller.enqueue(encoder.encode(text.slice(0, 17)))
        controller.enqueue(encoder.encode(text.slice(17)))
        controller.close()
      } }), { headers: { "content-type": "text/event-stream" } })
    }
    return Response.json({})
  } })
  try {
    const adapter = new HttpAgentAdapter({ baseUrl: `http://127.0.0.1:${server.port}` })
    const session = await adapter.start({ task: "x", directory: "." })
    const events = []
    for await (const event of session.events()) events.push(event)
    expect(events).toEqual([{ type: "text", text: "a" }, { type: "text", text: "c" }, { type: "done", outcome: "succeeded" }])
    await session.close()
  } finally { server.stop(true) }
})

test("reconnects with Last-Event-ID and suppresses replayed events", async () => {
  let streams = 0
  const lastIDs: string[] = []
  const server = Bun.serve({ port: 0, fetch(request) {
    const url = new URL(request.url)
    if (request.method === "POST" && url.pathname === "/sessions") return Response.json({ id: "s-reconnect" })
    if (url.pathname.endsWith("/events")) {
      streams++
      lastIDs.push(request.headers.get("last-event-id") ?? "")
      const encoder = new TextEncoder()
      if (streams === 1) {
        return new Response(new ReadableStream({ start(controller) {
          controller.enqueue(encoder.encode('id: e1\ndata: {"type":"text","text":"first"}\n\n'))
          controller.close()
        } }))
      }
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(encoder.encode('id: e1\ndata: {"type":"text","text":"first"}\n\n'))
        controller.enqueue(encoder.encode('id: e2\ndata: {"type":"done","outcome":"succeeded"}\n\n'))
        controller.close()
      } }))
    }
    return Response.json({})
  } })
  try {
    const adapter = new HttpAgentAdapter({ baseUrl: `http://127.0.0.1:${server.port}`, reconnectAttempts: 1, reconnectDelayMs: 1 })
    const session = await adapter.start({ task: "x", directory: "." })
    const events = []
    for await (const event of session.events()) events.push(event)
    expect(events).toEqual([{ type: "text", text: "first" }, { type: "done", outcome: "succeeded" }])
    expect(streams).toBe(2)
    expect(lastIDs[1]).toBe("e1")
    await session.close()
  } finally { server.stop(true) }
})

test("reports an incomplete stream as a failure instead of success", async () => {
  const server = Bun.serve({ port: 0, fetch(request) {
    const url = new URL(request.url)
    if (request.method === "POST" && url.pathname === "/sessions") return Response.json({ id: "s-partial" })
    if (url.pathname.endsWith("/events")) {
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode('data: {"type":"text","text":"partial"}\n\n'))
        controller.close()
      } }))
    }
    return Response.json({})
  } })
  try {
    const adapter = new HttpAgentAdapter({ baseUrl: `http://127.0.0.1:${server.port}`, reconnectAttempts: 0 })
    const session = await adapter.start({ task: "x", directory: "." })
    const events = []
    for await (const event of session.events()) events.push(event)
    expect(events[0]).toEqual({ type: "text", text: "partial" })
    expect(events.at(-1)).toMatchObject({ type: "error" })
    expect((events.at(-1) as { message?: string }).message).toMatch(/ended before a done/)
    expect(events.some((event) => event.type === "done" && event.outcome === "succeeded")).toBe(false)
    await session.close()
  } finally { server.stop(true) }
})
