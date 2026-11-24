import { createInterface } from "node:readline/promises"
import { redact, redactDeep } from "../security/redact.js"
import { OcxError } from "./errors.js"

const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR && process.env.TERM !== "dumb"

function paint(code: string, text: string) {
  if (!useColor) return text
  return `\u001b[${code}m${text}\u001b[0m`
}

export const color = {
  bold: (text: string) => paint("1", text),
  dim: (text: string) => paint("2", text),
  red: (text: string) => paint("31", text),
  green: (text: string) => paint("32", text),
  yellow: (text: string) => paint("33", text),
  cyan: (text: string) => paint("36", text),
}

export function write(text: string) {
  process.stdout.write(redact(text))
}

export function line(text = "") {
  write(text + "\n")
}

export function errorLine(text: string) {
  process.stderr.write(redact(text) + "\n")
}

export function heading(text: string) {
  line(color.bold(text))
}

export function field(label: string, value: string) {
  line(`${label.padEnd(24)} ${value}`)
}

export function printJson(value: unknown) {
  process.stdout.write(JSON.stringify(redactDeep(value), null, 2) + "\n")
}

export function isInteractive() {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY) && !process.env.CI
}

export async function confirm(question: string, defaultYes = false) {
  if (!isInteractive()) return defaultYes
  const suffix = defaultYes ? " [Y/n] " : " [y/N] "
  const rl = createInterface({ input: process.stdin, output: process.stderr })
  try {
    const answer = await rl.question(question + suffix)
    const normalized = answer.trim().toLowerCase()
    if (!normalized) return defaultYes
    return normalized === "y" || normalized === "yes"
  } finally {
    rl.close()
  }
}

export function fail(cause: unknown) {
  const error = cause instanceof OcxError ? cause : undefined
  errorLine(error ? error.message : cause instanceof Error ? cause.message : String(cause))
  if (process.env.OCX_DEBUG && cause instanceof Error && cause.stack) errorLine(cause.stack)
  process.exitCode = error?.exitCode ?? 1
}
