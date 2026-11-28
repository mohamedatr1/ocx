import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { treeSignature } from "./watch.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-watch-"))
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("non-git watch signature", () => {
  test("changes when an indexed file is added or edited and ignores ignored paths", async () => {
    fs.writeFileSync(path.join(root, "a.ts"), "export const a = 1\n")
    fs.writeFileSync(path.join(root, ".gitignore"), "ignored/\n")
    fs.mkdirSync(path.join(root, "ignored"))
    fs.writeFileSync(path.join(root, "ignored", "x.ts"), "export const x = 1\n")
    const first = await treeSignature(root)
    expect(first).toContain("a.ts")
    expect(first).not.toContain("ignored/x.ts")
    fs.writeFileSync(path.join(root, "a.ts"), "export const a = 2\n")
    const second = await treeSignature(root)
    expect(second).not.toBe(first)
    fs.writeFileSync(path.join(root, "b.ts"), "export const b = 1\n")
    expect(await treeSignature(root)).not.toBe(second)
  })
})
