/** @jsxImportSource @opentui/solid */
import { expect, test } from "bun:test"
import type { Plugin } from "@opencode/plugin/tui"
import { createAppFixture } from "./fixture/app"

test("host-provided builtin slash commands load and run", async () => {
  const plugin: Plugin.Definition = {
    id: "test.host-builtin",
    setup(context) {
      context.ui.slot({
        append: "home.footer",
        render: () => <text>host builtin ready</text>,
      })
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "test.host-builtin.run",
            title: "Host builtin",
            palette: true,
            slash: { name: "host-builtin" },
            run() {
              context.ui.toast.show({ message: "host builtin ran" })
            },
          },
        ],
      }))
    },
  }

  await using setup = await createAppFixture({ plugins: [plugin] })
  await setup.ready
  await setup.waitForFrame((frame) => frame.includes("host builtin ready"))
  setup.mockInput.typeText("/host-builtin")
  await setup.waitForFrame((frame) => frame.includes("/host-builtin") && frame.includes("Host builtin"))
  setup.mockInput.pressEnter()
  await setup.waitForFrame((frame) => frame.includes("host builtin ran"))
  expect(setup.captureCharFrame()).toContain("host builtin ran")
}, 30_000)
