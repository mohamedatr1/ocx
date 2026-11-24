import fs from "node:fs"
import path from "node:path"
import { OcxError } from "./errors.js"
import { run, type RunOptions } from "./process.js"

export function selfCommand(): string[] {
  const exec = process.execPath
  if (/(?:^|[\\/])(?:ocx|opencode)(?:\.exe)?$/i.test(exec)) return [exec]
  return [exec, Bun.main]
}

export async function runSelf(args: readonly string[], options: RunOptions = {}) {
  const command = selfCommand()
  const [executable, ...prefix] = command
  if (!executable) throw new OcxError("self-command", "cannot resolve the OCX executable", 1)
  return run(executable, [...prefix, ...args], options)
}

export function fileExists(file: string) {
  return fs.existsSync(file)
}

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T
  } catch {
    return fallback
  }
}

export function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(value, null, 2) + "\n")
  fs.renameSync(temp, file)
}
