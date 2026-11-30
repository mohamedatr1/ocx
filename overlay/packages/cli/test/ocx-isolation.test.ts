import { expect, test } from "bun:test"
import { defaultPort, filename } from "../src/services/service-config"

test("OCX service registration and port are separate from OpenCode", () => {
  const previous = process.env.OCX_ISOLATED
  process.env.OCX_ISOLATED = "1"
  try {
    expect(filename()).toBe("service-ocx.json")
    expect(defaultPort()).not.toBe(defaultPort("latest"))
    expect(defaultPort()).toBe(defaultPort())
  } finally {
    if (previous === undefined) delete process.env.OCX_ISOLATED
    else process.env.OCX_ISOLATED = previous
  }
})
