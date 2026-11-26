/** @jsxImportSource @opentui/solid */
import { expect, test } from "bun:test"
import { completionPlugin } from "../../cli/src/ocx/complete/plugin"
import { createAppFixture } from "./fixture/app"
import { directory, json } from "./fixture/tui-client"

test("predicts the next word and then a following word completion", async () => {
  const session = {
    id: "ses_complete_words",
    title: "Completion words",
    projectID: "proj_test",
    location: { directory },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: 1, updated: 2 },
  }
  await using setup = await createAppFixture({
    width: 100,
    height: 30,
    args: { sessionID: session.id },
    plugins: [completionPlugin],
    fetch: (url) => {
      if (url.pathname === "/api/session") return json({ data: [session], cursor: {} })
      if (url.pathname === `/api/session/${session.id}`) return json({ data: session })
      if (url.pathname === `/api/session/${session.id}/message`) return json({ data: [], cursor: {} })
      if (url.pathname === `/api/session/${session.id}/inbox`) return json({ data: [] })
      if (url.pathname === `/api/session/${session.id}/permission`) return json({ data: [] })
      if (url.pathname === `/api/session/${session.id}/form`) return json({ data: [] })
      if (url.pathname === `/api/session/${session.id}/prompt`) return json({ data: {} })
    },
  })
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Completion words"))
  await setup.mockInput.typeText("I want ")
  await setup.waitForFrame((frame) => frame.includes("I want to"))
  setup.mockInput.pressTab()
  await setup.renderOnce()
  await setup.mockInput.typeText("impl")
  await setup.waitForFrame((frame) => frame.includes("I want to implement"))
  setup.mockInput.pressTab()
  await setup.renderOnce()
  expect(setup.captureCharFrame()).toContain("I want to implement ")
}, 120_000)
