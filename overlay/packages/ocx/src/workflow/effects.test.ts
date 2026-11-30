import { expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { EffectJournal, idempotencyKey } from "./effects.js"

test("stable keys are order-independent", () => {
  expect(idempotencyKey({ b: 2, a: 1 })).toBe(idempotencyKey({ a: 1, b: 2 }))
  expect(idempotencyKey({ a: 1 })).not.toBe(idempotencyKey({ a: 2 }))
})

test("journal suppresses duplicate effects and survives reopening", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-effects-"))
  const file = path.join(dir, "journal.json")
  const key = idempotencyKey({ operation: "delete", target: "/tmp/x" })
  const first = EffectJournal.open(file)
  expect(first.claim(key)).toBe("new")
  first.complete(key, "digest")
  expect(EffectJournal.open(file).claim(key)).toBe("duplicate")
  expect(EffectJournal.open(file).get(key)?.status).toBe("completed")
  first.release(key)
  expect(EffectJournal.open(file).claim(key)).toBe("new")
  fs.rmSync(dir, { recursive: true, force: true })
})
