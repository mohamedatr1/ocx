#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8")
const manifest = JSON.parse(read("version.json")) as {
  schemaVersion: number
  product: string
  ocx: string
  upstream: { version: string; commit: string }
  android: { versionCode: number; versionName: string }
  remoteProtocol: number
}
if (manifest.schemaVersion !== 1) throw new Error("version.json schemaVersion must be 1")
if (manifest.product !== "OCX") throw new Error("version.json product must be OCX")
const lock = JSON.parse(read("upstream.lock")) as { ocxVersion: string; upstream: { version: string; commit: string } }
const ocxPackage = JSON.parse(read("overlay/packages/ocx/package.json")) as { version: string }
const android = read("remote/android/app/build.gradle.kts")
const protocol = /export const PROTOCOL_VERSION = (\d+)/.exec(read("overlay/packages/cli/src/remote/store.ts"))
const androidCode = /versionCode = (\d+)/.exec(android)
const androidName = /versionName = "([^"]+)"/.exec(android)
const checks: Array<[string, unknown, unknown]> = [
  ["version.json ocx vs OCX package", manifest.ocx, ocxPackage.version],
  ["version.json ocx vs upstream.lock", manifest.ocx, lock.ocxVersion],
  ["version.json upstream version", manifest.upstream.version, lock.upstream.version],
  ["version.json upstream commit", manifest.upstream.commit, lock.upstream.commit],
  ["version.json Android versionCode", manifest.android.versionCode, Number(androidCode?.[1])],
  ["version.json Android versionName", manifest.android.versionName, androidName?.[1]],
  ["version.json protocol vs companion", manifest.remoteProtocol, Number(protocol?.[1])],
]
let failed = 0
for (const [name, expected, actual] of checks) {
  if (expected !== actual) {
    console.error(`${name}: manifest=${String(expected)} source=${String(actual)}`)
    failed++
  }
}
if (failed) process.exit(1)
console.log("version identity check passed: OCX, upstream, Android and protocol agree")
