import { describe, expect, test } from "bun:test"
import type { KeymapCommand } from "@opencode/plugin/tui/context"
import type { Plugin } from "@opencode/plugin/tui"
import { ocxTuiPlugins, splitArgs } from "../src/ocx/tui"

describe("OCX TUI commands", () => {
  test("splits quoted slash arguments", () => {
    expect(splitArgs("dictate 15 fr")).toEqual(["dictate", "15", "fr"])
    expect(splitArgs('speak "hello world"')).toEqual(["speak", "hello world"])
    expect(splitArgs("")).toEqual([])
  })

  test("registers voice and every OCX command family as slash commands", () => {
    const commands: KeymapCommand[] = []
    const context = {
      ui: {
        slot: (claim: { render: () => unknown }) => claim.render(),
      },
      keymap: {
        layer: (factory: () => { commands?: readonly KeymapCommand[] }) => {
          commands.push(...(factory().commands ?? []))
        },
      },
      renderer: { currentFocusedEditor: null },
      storage: {
        store: () => [{ language: "", device: "" }, async () => {}],
      },
    } as unknown as Plugin.Context

    ocxTuiPlugins[0]!.setup(context)

    const names = commands.flatMap((command) => (command.slash ? [command.slash.name] : []))
    for (const name of ["voice", "ocx", "index", "memory", "security", "verify", "doctor", "eval", "model", "config", "upstream"]) {
      expect(names).toContain(name)
    }
  })
})
