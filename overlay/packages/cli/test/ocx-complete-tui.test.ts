import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, test } from "bun:test"
import type { KeymapCommand, KeymapLayer } from "@opencode/plugin/tui/context"
import type { Plugin } from "@opencode/plugin/tui"
import { ocxTuiPlugins } from "../src/ocx/tui"

describe("OCX prompt completion plugin", () => {
  test("registers the completion slash command and disposes cleanly", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-complete-plugin-"))
    const previous = { state: process.env.OCX_STATE_DIR, xdg: process.env.XDG_STATE_HOME }
    process.env.OCX_STATE_DIR = path.join(root, "state")
    process.env.XDG_STATE_HOME = path.join(root, "opencode")
    const commands: KeymapCommand[] = []
    const stores = new Map<string, object>()
    let frameCallback: (() => Promise<void>) | undefined
    let slotClaims = 0

    const context = {
      options: {},
      app: { name: "test", version: "test", channel: "test" },
      ui: {
        router: { current: () => ({ type: "home" }) },
        slot: () => {
          slotClaims++
          return () => {}
        },
        toast: { show: () => {} },
      },
      keymap: {
        mode: { current: () => "base" },
        layer: (factory: () => KeymapLayer) => {
          commands.push(...(factory().commands ?? []))
        },
      },
      renderer: {
        currentFocusedEditor: null,
        hasSelection: false,
        setFrameCallback: (callback: () => Promise<void>) => {
          frameCallback = callback
        },
        removeFrameCallback: (callback: () => Promise<void>) => {
          if (frameCallback === callback) frameCallback = undefined
        },
      },
      data: {
        on: () => () => {},
        session: {
          list: () => [],
          get: () => undefined,
          sync: async () => {},
          message: { list: () => [], sync: async () => {} },
        },
      },
      storage: {
        store: (key: string, options: { initial: object }) => {
          const state = stores.get(key) ?? structuredClone(options.initial)
          stores.set(key, state)
          return [state, async (mutation: (draft: object) => void) => mutation(state)]
        },
      },
      theme: { text: { muted: {} } },
    } as unknown as Plugin.Context

    const cleanup = await ocxTuiPlugins[1]!.setup(context)
    const completion = commands.find((command) => command.slash?.name === "complete")
    expect(completion).toBeDefined()
    expect(completion?.id).toBe("ocx.complete.toggle")
    expect(commands.map((command) => command.id)).toEqual(
      expect.arrayContaining(["ocx.complete.accept", "ocx.complete.dismiss", "ocx.complete.clear"]),
    )
    expect(frameCallback).toBeDefined()
    expect(slotClaims).toBe(1)

    await cleanup?.()
    expect(frameCallback).toBeUndefined()
    if (previous.state === undefined) delete process.env.OCX_STATE_DIR
    else process.env.OCX_STATE_DIR = previous.state
    if (previous.xdg === undefined) delete process.env.XDG_STATE_HOME
    else process.env.XDG_STATE_HOME = previous.xdg
    fs.rmSync(root, { recursive: true, force: true })
  })
})
