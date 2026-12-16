import { expect, test } from "bun:test"
import { detectSandbox, requireSandbox, runSandboxed, sandboxCommand, type SandboxBackend } from "./sandbox-runner.js"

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

test("sandbox plans restrict filesystem scope and network explicitly", () => {
  const root = process.platform === "win32" ? "C:/workspace" : "/workspace"
  const linux: SandboxBackend = { name: "bubblewrap", path: "/usr/bin/bwrap" }
  const plan = sandboxCommand(linux, "bun", ["test"], { root, allowNetwork: false, readOnly: false })
  expect(plan).toContain("--unshare-all")
  expect(plan).toContain("--cap-drop")
  expect(plan).toContain("--ro-bind")
  // The whole host root must not be read-only bound as a single mount.
  for (let index = 0; index < plan.length - 2; index++) {
    if (plan[index] === "--ro-bind") expect(plan[index + 1]).not.toBe("/")
  }
  expect(plan).toContain("--bind")
  expect(plan).not.toContain("--share-net")
  expect(sandboxCommand(linux, "bun", ["test"], { root, allowNetwork: true, readOnly: true })).toContain("--share-net")

  const mac: SandboxBackend = { name: "sandbox-exec", path: "/usr/bin/sandbox-exec" }
  const profile = sandboxCommand(mac, "bun", ["test"], { root, allowNetwork: false, readOnly: true }).join(" ")
  expect(profile).toContain("(deny default)")
  expect(profile).toContain("(deny network*)")
  expect(profile).not.toContain("(allow default)")
})
