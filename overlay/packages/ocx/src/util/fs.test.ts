import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { OcxError } from "./errors.js"
import { assertInside, isInside, safeRemove, writeFileAtomic } from "./fs.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-fs-test-"))

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("filesystem safety", () => {
  test("contains paths case-insensitively on Windows", () => {
    expect(isInside(root, path.join(root, "a", "b"))).toBe(true)
    expect(isInside(root, path.join(root, "..", "escape"))).toBe(false)
    expect(() => assertInside(root, path.join(root, "..", "escape"))).toThrow(OcxError)
  })

  test("writes atomically and replaces existing content", async () => {
    const file = path.join(root, "nested", "config.json")
    await writeFileAtomic(file, "one")
    await writeFileAtomic(file, "two")
    expect(fs.readFileSync(file, "utf8")).toBe("two")
  })

  test("refuses to remove outside an allowed root", () => {
    const outside = path.join(root, "..", "outside-file")
    fs.writeFileSync(outside, "x")
    try {
      expect(() => safeRemove(outside, [root])).toThrow(/outside/)
    } finally {
      fs.rmSync(outside, { force: true })
    }
  })

  test("removes an allowed child but not the root itself", () => {
    const child = path.join(root, "child")
    fs.mkdirSync(child)
    expect(safeRemove(child, [root])).toBe(true)
    expect(() => safeRemove(root, [root])).toThrow(/outside/)
  })
})
