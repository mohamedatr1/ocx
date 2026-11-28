import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { openDatabase, readVersion, type Migration } from "./db.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-db-recovery-"))
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

const v1: Migration = {
  version: 1,
  name: "v1",
  statements: ["CREATE TABLE sample (id TEXT PRIMARY KEY)"],
}
const badV2: Migration = {
  version: 2,
  name: "bad-v2",
  statements: ["CREATE TABLE other (id TEXT PRIMARY KEY)", "THIS IS NOT SQL"],
}

describe("database migration recovery", () => {
  test("keeps the previous schema and writes a backup when a migration fails", () => {
    const file = path.join(root, "index.db")
    const backups = path.join(root, "backups")
    const initial = openDatabase(file, [v1], backups)
    initial.db.close()
    const check = openDatabase(file, [v1], backups)
    expect(readVersion(check.db)).toBe(1)
    check.db.close()

    expect(() => openDatabase(file, [v1, badV2], backups)).toThrow()
    const reopened = openDatabase(file, [v1], backups)
    try {
      expect(readVersion(reopened.db)).toBe(1)
      expect(reopened.db.query("SELECT name FROM sqlite_master WHERE type='table' AND name='other'").get()).toBeNull()
    } finally {
      reopened.db.close()
    }
    expect(fs.readdirSync(backups).some((name) => name.endsWith(".bak"))).toBe(true)
  })
})
