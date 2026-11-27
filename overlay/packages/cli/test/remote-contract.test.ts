import fs from "node:fs"
import path from "node:path"
import { describe, expect, test } from "bun:test"
import { eventNeedsApprovals, REMOTE_COMMAND_EXECUTION, routeScope } from "../src/remote/server"
import { REMOTE_UPSTREAM_API_VERSION } from "../src/remote/upstream-api"
import { capabilitiesForScopes, requiredCapabilities } from "../src/remote/capabilities"

const fixture = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dir, "../../../../docs/remote/protocol-v1.json"), "utf8"),
) as { protocol: number; basePath: string; routes: Array<{ method: string; path: string; scope: string }> }

describe("remote protocol v1 contract", () => {
  test("remote command execution stays disabled until host-approved execution exists", () => {
    expect(REMOTE_COMMAND_EXECUTION).toBe("disabled")
  })

  test("remote upstream API adapter exposes a versioned boundary", () => {
    expect(REMOTE_UPSTREAM_API_VERSION).toBe(1)
  })

  test("approval events are classified for scope filtering", () => {
    expect(eventNeedsApprovals("permission.asked")).toBe(true)
    expect(eventNeedsApprovals("form.updated")).toBe(true)
    expect(eventNeedsApprovals("session.updated")).toBe(false)
    expect(eventNeedsApprovals(undefined)).toBe(false)
  })

  test("fixture version matches the companion protocol", async () => {
    const { PROTOCOL_VERSION } = await import("../src/remote/store")
    expect(fixture.protocol).toBe(PROTOCOL_VERSION)
    expect(fixture.basePath).toBe("/v1")
  })

  test("fine-grained capabilities are deny-by-default and route-scoped", () => {
    expect([...capabilitiesForScopes(["projects"])]).toEqual(["project.read"])
    expect([...capabilitiesForScopes(["files"])].sort()).toEqual(["fs.read", "fs.write"])
    expect(requiredCapabilities("GET", "/v1/projects/p/file")).toEqual(["fs.read"])
    expect(requiredCapabilities("POST", "/v1/projects/p/host/folder")).toEqual(["fs.write"])
    expect(requiredCapabilities("POST", "/v1/projects/p/sessions/s/prompt")).toEqual(["session.control"])
    expect(requiredCapabilities("POST", "/v1/projects/p/sessions/s/model")).toEqual(["model.switch"])
    expect(capabilitiesForScopes([]).size).toBe(0)
  })

  test("every documented route resolves to its documented capability", () => {
    for (const route of fixture.routes) expect([route.method, route.path, routeScope(route.method, route.path)]).toEqual([route.method, route.path, route.scope])
  })
})
