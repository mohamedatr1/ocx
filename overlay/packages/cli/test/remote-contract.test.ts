import fs from "node:fs"
import path from "node:path"
import { describe, expect, test } from "bun:test"
import { routeScope } from "../src/remote/server"

const fixture = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dir, "../../../../docs/remote/protocol-v1.json"), "utf8"),
) as { protocol: number; basePath: string; routes: Array<{ method: string; path: string; scope: string }> }

describe("remote protocol v1 contract", () => {
  test("fixture version matches the companion protocol", async () => {
    const { PROTOCOL_VERSION } = await import("../src/remote/store")
    expect(fixture.protocol).toBe(PROTOCOL_VERSION)
    expect(fixture.basePath).toBe("/v1")
  })

  test("every documented route resolves to its documented capability", () => {
    for (const route of fixture.routes) expect([route.method, route.path, routeScope(route.method, route.path)]).toEqual([route.method, route.path, route.scope])
  })
})
