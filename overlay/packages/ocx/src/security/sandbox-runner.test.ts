import { expect, test } from "bun:test"
import { detectSandbox, requireSandbox, runSandboxed } from "./sandbox-runner.js"

test("unsupported platforms refuse high-risk execution instead of falling back", async () => {
  if (process.platform === "win32") {
    expect(detectSandbox()).toBeUndefined()
    expect(() => requireSandbox({ root: process.cwd() })).toThrow(/sandbox/)
    await expect(runSandboxed(process.execPath, ["-e", "console.log('unsafe')"], { root: process.cwd() })).rejects.toThrow(/sandbox/)
  }
})

test("sandbox wrapping never silently uses the host command", () => {
  if (process.platform === "win32") return
  const backend = detectSandbox()
  if (!backend) return
  expect(requireSandbox({ root: process.cwd() }).name).toBe(backend.name)
})
