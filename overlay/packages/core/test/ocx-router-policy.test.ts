import { describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { loadRouterPolicy, routerPolicyPath } from "../src/plugin/ocx-router-policy.js"

describe("router policy", () => {
  test("loads an explicit provider/model policy", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-router-"))
    const env = { OCX_DATA_DIR: path.join(dir, "data") }
    try {
      fs.mkdirSync(env.OCX_DATA_DIR, { recursive: true })
      fs.writeFileSync(routerPolicyPath(env), JSON.stringify({ providerID: "openrouter", id: "x-ai/grok-4.20", task: "large-context" }))
      expect(loadRouterPolicy(env)).toMatchObject({ providerID: "openrouter", id: "x-ai/grok-4.20" })
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("ignores missing or malformed policy", () => {
    expect(loadRouterPolicy({ OCX_DATA_DIR: path.join(os.tmpdir(), "missing-ocx-router") })).toBeNull()
  })
})
