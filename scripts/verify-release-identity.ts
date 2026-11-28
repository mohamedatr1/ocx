#!/usr/bin/env bun
/**
 * Release identity gate.
 *
 * A checksum-only check is insufficient: an old manifest can describe an old
 * binary perfectly. This gate binds the manifest to the current source commit
 * and verifies every binary/hash/size pair plus the host binary's reported build.
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const dir = path.resolve(process.argv.find((arg) => arg.startsWith("--dir="))?.slice(6) ?? "artifacts")
const manifestFile = path.join(dir, "release-manifest.json")
const sumsFile = path.join(dir, "SHA256SUMS")
const requireAll = process.argv.includes("--release")

function fail(message: string): never {
  throw new Error(`release identity: ${message}`)
}

function sha256(file: string) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")
}

const head = Bun.spawnSync({ cmd: ["git", "rev-parse", "--short", "HEAD"], cwd: root, stdout: "pipe" }).stdout.toString().trim()
const expected = process.env.OCX_BUILD_COMMIT ?? head
const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8")) as {
  format?: string
  version?: number
  buildCommit?: string
  artifacts?: { platform?: string; file?: string; size?: number; sha256?: string }[]
}
if (manifest.format !== "ocx-release-manifest" || manifest.version !== 1 || !Array.isArray(manifest.artifacts)) fail("invalid manifest")
if (!manifest.buildCommit || !expected.startsWith(manifest.buildCommit) && !manifest.buildCommit.startsWith(expected)) {
  fail(`manifest build ${manifest.buildCommit ?? "missing"} does not match source ${expected}`)
}

const sums = new Map<string, string>()
for (const line of fs.readFileSync(sumsFile, "utf8").split(/\r?\n/).filter(Boolean)) {
  const match = /^([0-9a-f]{64})\s{2}(.+)$/.exec(line)
  if (!match) fail(`invalid SHA256SUMS line: ${line}`)
  const file = match[2]!
  const resolved = path.resolve(dir, file)
  if (!resolved.startsWith(dir + path.sep)) fail(`unsafe checksum path: ${file}`)
  if (sha256(resolved) !== match[1]) fail(`checksum mismatch: ${file}`)
  sums.set(file.replaceAll("\\", "/"), match[1]!)
}

if (manifest.artifacts.length === 0) fail("no artifacts")
const seen = new Set<string>()
for (const artifact of manifest.artifacts) {
  if (!artifact.platform || !artifact.file || typeof artifact.size !== "number" || !artifact.sha256) fail("invalid artifact entry")
  const file = artifact.file.replaceAll("\\", "/")
  const resolved = path.resolve(dir, file)
  if (!resolved.startsWith(dir + path.sep)) fail(`unsafe artifact path: ${file}`)
  if (!fs.existsSync(resolved)) fail(`missing artifact: ${file}`)
  const data = fs.readFileSync(resolved)
  if (data.byteLength !== artifact.size) fail(`size mismatch: ${file}`)
  if (sha256(resolved) !== artifact.sha256.toLowerCase()) fail(`manifest hash mismatch: ${file}`)
  if (sums.get(file) !== artifact.sha256.toLowerCase()) fail(`checksum/manifest mismatch: ${file}`)
  seen.add(file)
}
if (requireAll) {
  for (const file of sums.keys()) if (!seen.has(file)) fail(`checksum has no manifest entry: ${file}`)
  if (!fs.existsSync(path.join(dir, "sbom.cdx.json"))) fail("SBOM is missing")
  if (!fs.existsSync(path.join(dir, "SHA256SUMS.sig"))) fail("signed release requires SHA256SUMS.sig")
}

const hostPlatform = `${process.platform}-${process.arch}`
const host = manifest.artifacts.find((artifact) => artifact.platform === hostPlatform)
if (host?.file) {
  const binary = path.resolve(dir, host.file)
  const result = Bun.spawnSync({ cmd: [binary, "version", "--json"], stdout: "pipe", stderr: "pipe", timeout: 30_000 })
  if (result.exitCode !== 0) fail(`host artifact failed --version: ${host.file}`)
  const reported = JSON.parse(new TextDecoder().decode(result.stdout)) as { build?: string; ocx?: string }
  if (reported.build !== manifest.buildCommit) fail(`host reported build ${reported.build}; manifest says ${manifest.buildCommit}`)
  console.log(`host ${host.file}: build ${reported.build}, ocx ${reported.ocx}`)
}

console.log(`verified ${manifest.artifacts.length} artifact(s) against source ${expected}`)
