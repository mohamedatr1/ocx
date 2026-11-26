import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { createIgnore, isSensitivePath } from "./ignore.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-ignore-"))
fs.mkdirSync(path.join(root, "src"), { recursive: true })
fs.mkdirSync(path.join(root, "ignored"), { recursive: true })
fs.writeFileSync(path.join(root, ".gitignore"), "ignored/\n*.log\n!keep.log\n")

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("ignore matching", () => {
  test("applies default excludes", () => {
    const ignore = createIgnore(root)
    expect(ignore.ignores("node_modules/pkg/index.js")).toBe(true)
    expect(ignore.ignores(".git/config")).toBe(true)
    expect(ignore.ignores("src/app.ts")).toBe(false)
    expect(ignore.ignores("node_modules", true)).toBe(true)
    expect(ignore.ignores("packages/app/node_modules", true)).toBe(true)
  })

  test("applies gitignore patterns and negation", () => {
    const ignore = createIgnore(root)
    expect(ignore.ignores("ignored/secret.ts")).toBe(true)
    expect(ignore.ignores("debug.log")).toBe(true)
    expect(ignore.ignores("keep.log")).toBe(false)
  })

  test("flags sensitive paths regardless of extension", () => {
    expect(isSensitivePath(".env")).toBe(true)
    expect(isSensitivePath(".env.local")).toBe(true)
    expect(isSensitivePath("config/credentials.json")).toBe(true)
    expect(isSensitivePath("certs/server.pem")).toBe(true)
    expect(isSensitivePath(".ssh/id_rsa")).toBe(true)
    expect(isSensitivePath(".envrc")).toBe(true)
    expect(isSensitivePath("config/auth.json")).toBe(true)
    expect(isSensitivePath("infra/terraform.tfstate")).toBe(true)
    expect(isSensitivePath("src/app.ts")).toBe(false)
  })
})
