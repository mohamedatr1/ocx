import { describe, expect, test } from "bun:test"
import type { KeymapCommand } from "@opencode/plugin/tui/context"
import type { Plugin } from "@opencode/plugin/tui"
import { commandHelp, formatActivity, ocxTuiPlugins, splitArgs } from "../src/ocx/tui"

describe("OCX TUI commands", () => {
  test("splits quoted slash arguments", () => {
    expect(splitArgs("dictate 15 fr")).toEqual(["dictate", "15", "fr"])
    expect(splitArgs('speak "hello world"')).toEqual(["speak", "hello world"])
    expect(splitArgs("")).toEqual([])
  })

  test("offers keyboard-friendly help and an accessible text mode", () => {
    const help = commandHelp(true)
    expect(help).toContain("/voice stop")
    expect(help).toContain("/ocx help")
    expect(help).toContain("waveform bars are hidden")
    expect(help).toContain("/ocx activity")
  })

  test("activity projection is text-only and handles empty state", () => {
    expect(formatActivity([])).toContain("No OCX activity recorded yet")
    const text = formatActivity(
      [{ time: "2026-11-28T10:00:00.000Z", event: "memory.proposed", id: "prop_1" }],
      [{ id: "wf_1", phase: "implement", task: "fix", updatedAt: "2026-11-28T10:01:00.000Z" }],
    )
    expect(text).toContain("memory.proposed (prop_1)")
    expect(text).toContain("wf_1")
  })

  test("registers voice and every OCX command family as slash commands", () => {
    const commands: KeymapCommand[] = []
    const context = {
      ui: {
        slot: () => {},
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
