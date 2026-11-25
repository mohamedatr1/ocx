import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import { VAD_MODEL, resolveVadModel, vadModelPath, vadStatus } from "./vad.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-vad-"))
const paths = resolvePaths({ OCX_DATA_DIR: path.join(root, "data"), OCX_CONFIG_DIR: path.join(root, "config") }, root)
const previous = process.env.OCX_VAD_MODEL
afterAll(() => {
  if (previous === undefined) delete process.env.OCX_VAD_MODEL
  else process.env.OCX_VAD_MODEL = previous
  fs.rmSync(root, { recursive: true, force: true })
})

describe("VAD model", () => {
  test("pins an HTTPS model with a SHA-256", () => {
    expect(VAD_MODEL.url.startsWith("https://")).toBe(true)
    expect(VAD_MODEL.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(VAD_MODEL.size).toBeGreaterThan(100_000)
    expect(VAD_MODEL.license).toContain("MIT")
  })

  test("resolves configured and installed paths", () => {
    delete process.env.OCX_VAD_MODEL
    expect(resolveVadModel(paths)).toBeUndefined()
    fs.mkdirSync(paths.models, { recursive: true })
    fs.writeFileSync(vadModelPath(paths), "vad")
    expect(resolveVadModel(paths)).toBe(vadModelPath(paths))
    expect(vadStatus(paths).installed).toBe(true)
    const custom = path.join(root, "custom.bin")
    fs.writeFileSync(custom, "vad")
    expect(resolveVadModel(paths, custom)).toBe(custom)
  })
})
