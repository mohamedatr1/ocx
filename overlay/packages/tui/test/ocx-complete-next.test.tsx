/** @jsxImportSource @opentui/solid */
import { expect, test } from "bun:test"
import { completionPlugin } from "../../cli/src/ocx/complete/plugin"
import { createAppFixture } from "./fixture/app"
import { directory, json } from "./fixture/tui-client"

test("offers a next-move prompt after a completed turn and accepts it with Tab", async () => {
  const session = {
    id: "ses_complete_next",
    title: "Completion next move",
    projectID: "proj_test",
    location: { directory },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: 1, updated: 3 },
  }
  const messages = [
    { id: "msg_user", type: "user", time: { created: 1 }, text: "add the flag" },
    {
      id: "msg_assistant",
      type: "assistant",
      agent: "build",
      model: { providerID: "test", modelID: "test" },
      time: { created: 2, completed: 3 },
      content: [{ type: "text", text: "All tests passed." }],
    },
  ]
  await using setup = await createAppFixture({
    width: 100,
    height: 30,
    args: { sessionID: session.id },
    plugins: [completionPlugin],
    fetch: (url) => {
      if (url.pathname === "/api/session") return json({ data: [session], cursor: {} })
      if (url.pathname === `/api/session/${session.id}`) return json({ data: session })
      if (url.pathname === `/api/session/${session.id}/message`) return json({ data: messages, cursor: {} })
      if (url.pathname === `/api/session/${session.id}/inbox`) return json({ data: [] })
      if (url.pathname === `/api/session/${session.id}/permission`) return json({ data: [] })
      if (url.pathname === `/api/session/${session.id}/form`) return json({ data: [] })
      if (url.pathname === `/api/session/${session.id}/prompt`) return json({ data: {} })
    },
  })
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Completion next move"))
  setup.events.emit({
    id: "evt_complete_next",
    created: 4,
    type: "session.execution.succeeded",
    durable: { aggregateID: session.id, seq: 1, version: 1 },
    data: { sessionID: session.id },
  })
  await setup.waitForFrame((frame) => frame.includes("Commit the changes"))
  expect(setup.captureCharFrame()).toContain("Commit the changes")
  await Bun.sleep(200)
  setup.mockInput.pressTab()
  await Bun.sleep(150)
  await setup.renderOnce()
  await setup.mockInput.typeText("x")
  await setup.waitForFrame((frame) => frame.includes("Commit the changesx"))
  expect(setup.captureCharFrame()).toContain("Commit the changesx")
}, 120_000)
