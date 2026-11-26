import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, expect, test } from "bun:test"
import { completionStateFile, createCompletionStore } from "./learning-store"

type TestState = { snapshot: { words: [string, number][] } }

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-learning-store-"))
const previous = {
  state: process.env.OCX_STATE_DIR,
  xdgState: process.env.XDG_STATE_HOME,
  channel: process.env.OPENCODE_CHANNEL,
}
process.env.OCX_STATE_DIR = path.join(root, "ocx-state")
process.env.XDG_STATE_HOME = path.join(root, "opencode-state")
process.env.OPENCODE_CHANNEL = "test-channel"

afterAll(() => {
  if (previous.state === undefined) delete process.env.OCX_STATE_DIR
  else process.env.OCX_STATE_DIR = previous.state
  if (previous.xdgState === undefined) delete process.env.XDG_STATE_HOME
  else process.env.XDG_STATE_HOME = previous.xdgState
  if (previous.channel === undefined) delete process.env.OPENCODE_CHANNEL
  else process.env.OPENCODE_CHANNEL = previous.channel
  fs.rmSync(root, { recursive: true, force: true })
})

test("stores learning under the OCX state root with private permissions", async () => {
  const store = createCompletionStore<TestState>("learning", { snapshot: { words: [] } }, "test-channel")
  await store[1]((draft) => {
    draft.snapshot.words = [["please", 2]]
  })
  const file = completionStateFile(process.env.OCX_STATE_DIR!, "learning")
  expect(fs.existsSync(file)).toBe(true)
  expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual({ snapshot: { words: [["please", 2]] } })
  if (process.platform !== "win32") {
    expect(fs.statSync(file).mode & 0o777).toBe(0o600)
    expect(fs.statSync(path.dirname(file)).mode & 0o777).toBe(0o700)
  }
})

test("migrates the legacy host-store file once and deletes it", () => {
  const legacy = path.join(process.env.XDG_STATE_HOME!, "opencode", "test-channel", "tui", "plugin.ocx.complete.shell.json")
  fs.mkdirSync(path.dirname(legacy), { recursive: true })
  fs.writeFileSync(legacy, JSON.stringify({ snapshot: { words: [["git", 2]] } }))
  const store = createCompletionStore<TestState>("shell", { snapshot: { words: [] } }, "test-channel")
  expect(store[0].snapshot.words).toEqual([["git", 2]])
  expect(fs.existsSync(legacy)).toBe(false)
  expect(fs.existsSync(completionStateFile(process.env.OCX_STATE_DIR!, "shell"))).toBe(true)
})
