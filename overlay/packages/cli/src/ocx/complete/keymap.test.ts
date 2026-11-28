import { expect, test } from "bun:test"
import { completionLayer } from "./keymap"
import { parseCompletionCommand, resolveOptions } from "./options"

test("custom keys replace defaults and are passed to the host keymap", () => {
  const options = resolveOptions({ acceptKeys: ["ctrl+y", "<leader>a"], dismissKeys: ["ctrl+g"] })
  const layer = completionLayer(options, () => undefined)
  expect(layer.mode).toBe("base")
  expect(layer.commands?.map((command) => command.bind)).toEqual(["ctrl+y,<leader>a", "ctrl+g", false, false])
})

test("empty key lists disable bindings instead of restoring defaults", () => {
  const layer = completionLayer(resolveOptions({ acceptKeys: [], dismissKeys: [] }), () => undefined)
  expect(layer.commands?.map((command) => command.bind)).toEqual([false, false, false, false])
})

test("rejects a key assigned to two completion actions", () => {
  expect(() => resolveOptions({ acceptKeys: ["tab"], dismissKeys: ["tab"] })).toThrow(/used by both acceptKeys and dismissKeys/)
  expect(() => resolveOptions({ acceptKeys: ["tab"], cycleNextKeys: ["tab"] })).toThrow(/used by both/)
})

test("commands fall through without an eligible suggestion", () => {
  let visible = false
  let eligible = false
  const suggestion = { visible: () => visible, accept: () => eligible, dismiss: () => eligible, canCycle: () => visible, cycle: () => eligible }
  const layer = completionLayer(resolveOptions({}), () => suggestion)
  for (const command of layer.commands!) {
    expect((command.enabled as () => boolean)()).toBe(false)
    expect(command.run()).toBe(false)
    visible = true
    expect((command.enabled as () => boolean)()).toBe(true)
    expect(command.run()).toBe(false)
    eligible = true
    expect(command.run()).toBeUndefined()
    visible = false
    eligible = false
  }
})

test("option parsing preserves host syntax and rejects invalid input", () => {
  expect(resolveOptions({})).toEqual({ enabled: true, completeAtLineEnd: false, completeShell: true, minSuggestedWordLength: 0, acceptKeys: ["tab", "right"], dismissKeys: ["escape"], cycleNextKeys: [], cyclePreviousKeys: [] })
  expect(resolveOptions({ completeAtLineEnd: true }).completeAtLineEnd).toBe(true)
  expect(resolveOptions({ acceptKeys: [" ctrl+y ", "ctrl+y"] }).acceptKeys).toEqual(["ctrl+y"])
  for (const input of [{ enabled: "yes" }, { completeAtLineEnd: "yes" }, { completeAtLineEnd: 1 }, { acceptKeys: false }, { acceptKeys: [""] }, { dismissKeys: [1] }, { cycleNextKeys: "tab" }, { cyclePreviousKeys: [null] }]) {
    expect(() => resolveOptions(input)).toThrow()
  }
})

test("minimum word length accepts non-negative integers and rejects invalid values", () => {
  for (const minSuggestedWordLength of [0, 5]) {
    expect(resolveOptions({ minSuggestedWordLength }).minSuggestedWordLength).toBe(minSuggestedWordLength)
  }
  for (const minSuggestedWordLength of [-1, 1.5, NaN, Infinity, "5", null, true]) {
    expect(() => resolveOptions({ minSuggestedWordLength })).toThrow("Prompt completion minSuggestedWordLength must be a non-negative integer")
  }
})

test("cycle commands have no default bindings and custom keys preserve direction", () => {
  const directions: number[] = []
  const suggestion = { visible: () => true, accept: () => true, dismiss: () => true, canCycle: () => true, cycle: (direction: 1 | -1) => { directions.push(direction); return true } }
  const layer = completionLayer(resolveOptions({ cycleNextKeys: ["alt+n"], cyclePreviousKeys: ["alt+p"] }), () => suggestion)
  for (const [id, binding] of [["ocx.complete.next", "alt+n"], ["ocx.complete.previous", "alt+p"]]) {
    const command = layer.commands!.find((command) => command.id === id)!
    expect(command.bind).toBe(binding)
    expect(command.palette).toBeUndefined()
    expect(command.run()).toBeUndefined()
  }
  expect(directions).toEqual([1, -1])
})

test("parses completion slash commands into toggle, explicit enable, and clear", () => {
  expect(parseCompletionCommand(undefined)).toEqual({ type: "toggle" })
  expect(parseCompletionCommand("")).toEqual({ type: "toggle" })
  expect(parseCompletionCommand("toggle")).toEqual({ type: "toggle" })
  expect(parseCompletionCommand("on")).toEqual({ type: "enable", value: true })
  expect(parseCompletionCommand("off")).toEqual({ type: "enable", value: false })
  expect(parseCompletionCommand("clear")).toEqual({ type: "clear" })
  expect(parseCompletionCommand("reset")).toEqual({ type: "clear" })
  expect(parseCompletionCommand("clear casing")).toEqual({ type: "casing" })
  expect(parseCompletionCommand("status")).toEqual({ type: "status" })
  expect(parseCompletionCommand("INFO")).toEqual({ type: "status" })
  expect(parseCompletionCommand("RESET CASING")).toEqual({ type: "casing" })
  expect(parseCompletionCommand("unknown")).toEqual({ type: "invalid" })
})
