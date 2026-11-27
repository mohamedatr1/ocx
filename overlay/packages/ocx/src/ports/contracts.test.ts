import { expect, test } from "bun:test"
import { isPortVersion, OCX_PORT_VERSION } from "./contracts.js"

test("OCX port contracts expose a stable version", () => {
  expect(OCX_PORT_VERSION).toBe(1)
  expect(isPortVersion(1)).toBe(true)
  expect(isPortVersion(2)).toBe(false)
  expect(isPortVersion("1")).toBe(false)
})
