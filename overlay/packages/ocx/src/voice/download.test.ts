import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { downloadVerified } from "./download.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-download-"))
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

function hash(data: string) {
  return new Bun.CryptoHasher("sha256").update(data).digest("hex")
}

describe("verified downloads", () => {
  test("accepts an existing matching file without fetching", async () => {
    const target = path.join(root, "model.bin")
    fs.writeFileSync(target, "weights")
    const result = await downloadVerified({
      url: "https://huggingface.co/example/model.bin",
      target,
      sha256: hash("weights"),
      size: 7,
      label: "test-model",
    })
    expect(result.downloaded).toBe(false)
  })

  test("rejects a tampered existing file", async () => {
    const target = path.join(root, "tampered.bin")
    fs.writeFileSync(target, "tampered")
    await expect(
      downloadVerified({
        url: "https://huggingface.co/example/model.bin",
        target,
        sha256: hash("weights"),
        size: 7,
        label: "test-model",
      }),
    ).rejects.toThrow(/does not match/)
  })
})
