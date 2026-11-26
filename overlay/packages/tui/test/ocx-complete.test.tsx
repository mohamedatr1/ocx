/** @jsxImportSource @opentui/solid */
import { expect, test } from "bun:test"
import { completionPlugin } from "../../cli/src/ocx/complete/plugin"
import { createAppFixture } from "./fixture/app"

test("accepts ghost text with the right arrow and with Tab", async () => {
  await using setup = await createAppFixture({ width: 100, height: 30, plugins: [completionPlugin] })
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("Ask anything"))

  await setup.mockInput.typeText("whate")
  await setup.waitForFrame((frame) => frame.includes("whatever"))
  setup.mockInput.pressArrow("right")
  await setup.renderOnce()
  expect(setup.captureCharFrame()).toContain("whatever")

  setup.mockInput.pressBackspace()
  setup.mockInput.pressBackspace()
  setup.mockInput.pressBackspace()
  await setup.renderOnce()
  expect(setup.captureCharFrame()).toContain("whate")
  await setup.waitForFrame((frame) => frame.includes("whatever"))
  setup.mockInput.pressTab()
  await setup.mockInput.typeText("!")
  await setup.renderOnce()
  const tabbed = setup.captureCharFrame()
  expect(tabbed).toContain("whatever!")
  expect(tabbed).not.toContain("whate!")
}, 120_000)

