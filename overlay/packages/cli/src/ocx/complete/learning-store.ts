import fs from "node:fs"
import path from "node:path"
import { createStore, reconcile, unwrap } from "solid-js/store"
import { opencodePaths, resolvePaths } from "@opencode/ocx/paths"

export type CompletionStore<T extends object> = readonly [
  ReturnType<typeof createStore<T>>[0],
  (mutation: (draft: T) => void) => Promise<void>,
]

export function learningAllowed(created: number | undefined, clearedAt?: number, pausedAt?: number, resumeAt?: number) {
  if (clearedAt !== undefined && (created === undefined || created < clearedAt)) return false
  if (pausedAt !== undefined && resumeAt !== undefined && (created === undefined || (created >= pausedAt && created < resumeAt))) return false
  return true
}

export function completionStateFile(stateRoot: string, name: string) {
  return path.join(stateRoot, "completion", `${name}.json`)
}

function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T
  } catch {
    return undefined
  }
}

function privateDirectory(directory: string) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  if (process.platform !== "win32") fs.chmodSync(directory, 0o700)
}

function writePrivate(file: string, value: unknown) {
  privateDirectory(path.dirname(file))
  const temporary = `${file}.${process.pid}.tmp`
  try {
    fs.writeFileSync(temporary, JSON.stringify(value), { mode: 0o600 })
    fs.renameSync(temporary, file)
    if (process.platform !== "win32") fs.chmodSync(file, 0o600)
  } catch (cause) {
    fs.rmSync(temporary, { force: true })
    throw cause
  }
}

function legacyFile(channel: string, name: string) {
  return path.join(opencodePaths().state, channel, "tui", `plugin.ocx.complete.${name}.json`)
}

/** OCX-owned, private completion state. Falls back to the old host-storage file once. */
export function createCompletionStore<T extends object>(name: string, initial: T, channel: string, sanitize?: (value: T) => T): CompletionStore<T> {
  const file = completionStateFile(resolvePaths().state, name)
  const legacy = legacyFile(channel, name)
  let loaded = readJson<T>(file)
  if (!loaded) {
    loaded = readJson<T>(legacy)
    if (loaded) {
      writePrivate(file, loaded)
      try {
        fs.rmSync(legacy, { force: true })
      } catch {}
    }
  }
  const seed = sanitize ? sanitize(loaded ?? initial) : loaded ?? initial
  if (loaded && sanitize && JSON.stringify(seed) !== JSON.stringify(loaded)) writePrivate(file, seed)
  const [store, setStore] = createStore<T>(seed)
  const update = async (mutation: (draft: T) => void) => {
    const draft = JSON.parse(JSON.stringify(unwrap(store))) as T
    mutation(draft)
    const next = sanitize ? sanitize(draft) : draft
    writePrivate(file, next)
    setStore(reconcile(next))
  }
  return [store, update] as const
}
