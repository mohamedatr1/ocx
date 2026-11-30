import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { ensurePrivateDir } from "../util/fs.js"

export type EffectRecord = { status: "claimed" | "completed" | "failed"; resultDigest?: string; updatedAt: string }
export type EffectJournalFile = { version: 1; effects: Record<string, EffectRecord> }
export type EffectClaim = "new" | "duplicate"

/** Stable key for an external effect; callers must include operation and target scope. */
export function idempotencyKey(parts: Record<string, unknown>): string {
  return crypto.createHash("sha256").update(canonical(parts)).digest("hex")
}

/**
 * Durable idempotency journal for host-side external effects. A claimed key is
 * never executed twice: a crash leaves it claimed, and recovery must either
 * complete it or explicitly release it after proving no effect occurred.
 */
export class EffectJournal {
  private constructor(private readonly file: string, private readonly data: EffectJournalFile) {}

  static open(file: string): EffectJournal {
    if (!fs.existsSync(file)) return new EffectJournal(file, { version: 1, effects: {} })
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as EffectJournalFile
    if (parsed.version !== 1 || !parsed.effects || typeof parsed.effects !== "object") throw new Error(`invalid effect journal: ${file}`)
    return new EffectJournal(file, parsed)
  }

  claim(key: string): EffectClaim {
    const existing = this.data.effects[key]
    if (existing) return "duplicate"
    this.data.effects[key] = { status: "claimed", updatedAt: new Date().toISOString() }
    this.save()
    return "new"
  }

  complete(key: string, resultDigest?: string) {
    this.require(key)
    this.data.effects[key] = { status: "completed", resultDigest, updatedAt: new Date().toISOString() }
    this.save()
  }

  fail(key: string) {
    this.require(key)
    this.data.effects[key] = { status: "failed", updatedAt: new Date().toISOString() }
    this.save()
  }

  /** Only call after proving the external effect did not happen. */
  release(key: string) {
    if (!this.data.effects[key]) return
    delete this.data.effects[key]
    this.save()
  }

  get(key: string) {
    return this.data.effects[key]
  }

  private require(key: string) {
    if (!this.data.effects[key]) throw new Error(`effect was not claimed: ${key}`)
  }

  private save() {
    ensurePrivateDir(path.dirname(this.file))
    const temporary = `${this.file}.${process.pid}.tmp`
    fs.writeFileSync(temporary, JSON.stringify(this.data, null, 2) + "\n", { mode: 0o600 })
    fs.renameSync(temporary, this.file)
  }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`
  }
  return JSON.stringify(value)
}
