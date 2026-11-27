import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { readUpstreamLock, upstreamSourceRoot } from "./service.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-upstream-"))
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

function write(repository: string) {
  const file = path.join(root, "upstream.lock")
  fs.writeFileSync(
    file,
    JSON.stringify({
      product: "OCX",
      ocxVersion: "0.1.0",
      upstream: {
        repository,
        baselineRelease: "v2.4.1",
        version: "2.4.1",
        commit: "6f0514052a3c859894ad01bb14cc14dda1e44b96",
      },
    }),
  )
  return file
}

describe("upstream lock", () => {
  test("accepts an HTTPS repository", () => {
    const lock = readUpstreamLock(write("https://github.com/anomalyco/opencode"))
    expect(lock.upstream.repository).toBe("https://github.com/anomalyco/opencode")
  })

  test("rejects an option-shaped repository that could reach git arguments", () => {
    expect(() => readUpstreamLock(write("--upload-pack=calc.exe"))).toThrow(/unsupported repository/)
    expect(() => readUpstreamLock(write("http://example.com/repo"))).toThrow(/unsupported repository/)
  })

  test("resolves the pinned upstream checkout rather than the OCX repository", async () => {
    const pinned = path.join(root, "upstream")
    fs.mkdirSync(path.join(pinned, ".git"), { recursive: true })
    await expect(upstreamSourceRoot(path.join(root, "upstream.lock"))).resolves.toBe(pinned)
  })
})
