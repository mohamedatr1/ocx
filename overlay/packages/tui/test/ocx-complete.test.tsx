/** @jsxImportSource @opentui/solid */
import { expect, test } from "bun:test"
import { completionPlugin } from "../../cli/src/ocx/complete/plugin"
import { createAppFixture } from "./fixture/app"

test("accepts ghost text with the right arrow", async () => {
  await using setup = await createAppFixture({ width: 100, height: 30, plugins: [completionPlugin] })
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Ask anything"))

  await setup.mockInput.typeText("whate")
  await setup.waitForFrame((frame) => frame.includes("whatever"))
  setup.mockInput.pressArrow("right")
  await setup.renderOnce()
  expect(setup.captureCharFrame()).toContain("whatever")
}, 120_000)
