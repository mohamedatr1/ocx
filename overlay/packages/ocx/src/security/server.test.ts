import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, expect, test } from "bun:test"
import { inspectServer } from "./server.js"
import { opencodePaths } from "../paths.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-server-"))
const env = { XDG_CONFIG_HOME: path.join(root, "config"), XDG_STATE_HOME: path.join(root, "state") }
const paths = opencodePaths(env, root)

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

test("reports configured non-loopback exposure and wildcard CORS without a live service", async () => {
  fs.mkdirSync(paths.config, { recursive: true })
  fs.writeFileSync(path.join(paths.config, "service.json"), JSON.stringify({ hostname: "0.0.0.0", port: 4096, cors: ["*"] }))
  const report = await inspectServer({ paths, live: false, env: {} })
  expect(report.configured).toMatchObject({ hostname: "0.0.0.0", port: 4096, passwordPresent: false })
  expect(report.findings.map((finding) => finding.id)).toEqual(expect.arrayContaining(["server-config-unauthenticated-remote", "server-config-non-loopback", "server-cors-wildcard"]))
  expect(report.defaultBind).not.toBe("127.0.0.1")
})

test("keeps a loopback config without exposure findings", async () => {
  fs.mkdirSync(paths.config, { recursive: true })
  fs.writeFileSync(path.join(paths.config, "service.json"), JSON.stringify({ hostname: "127.0.0.1", port: 4096, password: "set", cors: ["http://localhost:3000"] }))
  const report = await inspectServer({ paths, live: false, env: {} })
  expect(report.configured).toMatchObject({ hostname: "127.0.0.1", passwordPresent: true })
  expect(report.findings).toEqual([])
})
