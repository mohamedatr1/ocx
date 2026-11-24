process.env.OCX_DEV = "1"

import { describe, expect, test } from "bun:test"

const { Commands } = await import("../src/commands/commands")

const native = [
  "upgrade",
  "uninstall",
  "acp",
  "api",
  "debug",
  "auth",
  "login",
  "mcp",
  "plugin",
  "models",
  "stats",
  "mini",
  "run",
  "session",
  "service",
  "reload",
  "machine",
  "pair",
  "serve",
]

const ocx = ["doctor", "version", "update", "upstream", "voice", "index", "memory", "security", "verify", "model", "eval", "config", "native"]

describe("OCX CLI contract", () => {
  test("preserves every native command", () => {
    for (const name of native) expect((Commands.commands as Record<string, unknown>)[name]).toBeDefined()
  })

  test("adds the OCX command families without duplicate root names", () => {
    for (const name of ocx) expect((Commands.commands as Record<string, unknown>)[name]).toBeDefined()
    const names = Object.keys(Commands.commands)
    expect(new Set(names).size).toBe(names.length)
  })

  test("OCX owns update while upgrade remains available", () => {
    expect(Commands.commands.update).toBeDefined()
    expect(Commands.commands.upgrade).toBeDefined()
    expect(Commands.commands.upgrade?.aliases.map((node) => node.name)).not.toContain("update")
  })

  test("native escape hatch and security subcommands are registered", () => {
    expect(Commands.commands.native).toBeDefined()
    expect(Commands.commands.security?.commands.secrets).toBeDefined()
    expect(Commands.commands.security?.commands.profile?.commands.install).toBeDefined()
    expect(Commands.commands.memory?.commands.remember).toBeDefined()
    expect(Commands.commands.voice?.commands["remove-model"]).toBeDefined()
    expect(Commands.commands.eval?.commands.run).toBeDefined()
  })
})
