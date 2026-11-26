#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"

const args = process.argv.slice(2)
const release = args.includes("--release")
const requireSignature = args.includes("--require-signature") || release
const positional = args.filter((arg) => !arg.startsWith("--"))
const dir = path.resolve(positional[0] ?? "packages/cli/dist-ocx")
const publicKeyFile = positional[1] ?? path.join(dir, "release-signing-key.pub")
const sums = path.join(dir, "SHA256SUMS")
const signature = path.join(dir, "SHA256SUMS.sig")
if (!fs.existsSync(sums)) throw new Error(`missing ${sums}`)
const signed = fs.existsSync(signature)
if (requireSignature && !signed) throw new Error("release signature is required but SHA256SUMS.sig is missing")
if (signed && !fs.existsSync(publicKeyFile)) throw new Error(`missing public key ${publicKeyFile}`)

const checksums = new Map<string, string>()
const lines = fs.readFileSync(sums, "utf8").split(/\r?\n/).filter(Boolean)
for (const line of lines) {
  const match = /^([0-9a-f]{64})\s{2}(.+)$/.exec(line)
  if (!match) throw new Error(`invalid checksum line: ${line}`)
  const file = match[2]!
  const resolved = path.resolve(dir, file)
  if (resolved !== path.join(dir, file) || !resolved.startsWith(dir + path.sep)) throw new Error(`unsafe checksum path: ${file}`)
  if (!fs.existsSync(resolved)) throw new Error(`missing artifact: ${resolved}`)
  const actual = crypto.createHash("sha256").update(fs.readFileSync(resolved)).digest("hex")
  if (actual !== match[1]) throw new Error(`checksum mismatch: ${file}`)
  checksums.set(file.replaceAll("\\", "/"), match[1]!)
}
if (signed) {
  const ok = crypto.verify(null, fs.readFileSync(sums), fs.readFileSync(publicKeyFile, "utf8"), Buffer.from(fs.readFileSync(signature, "utf8").trim(), "base64"))
  if (!ok) throw new Error("release checksum signature verification failed")
}

const manifestFile = path.join(dir, "release-manifest.json")
if (fs.existsSync(manifestFile)) {
  const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8")) as {
    format?: string
    version?: number
    artifacts?: { file?: string; size?: number; sha256?: string }[]
  }
  if (manifest.format !== "ocx-release-manifest" || manifest.version !== 1 || !Array.isArray(manifest.artifacts)) {
    throw new Error("release manifest is invalid")
  }
  const seen = new Set<string>()
  for (const artifact of manifest.artifacts) {
    if (typeof artifact.file !== "string" || typeof artifact.size !== "number" || typeof artifact.sha256 !== "string") {
      throw new Error("release manifest artifact is invalid")
    }
    const file = artifact.file.replaceAll("\\", "/")
    const resolved = path.resolve(dir, file)
    if (resolved !== path.join(dir, file) || !resolved.startsWith(dir + path.sep)) throw new Error(`unsafe manifest path: ${file}`)
    if (!fs.existsSync(resolved)) throw new Error(`manifest artifact is missing: ${file}`)
    const data = fs.readFileSync(resolved)
    if (data.byteLength !== artifact.size) throw new Error(`manifest size mismatch: ${file}`)
    if (crypto.createHash("sha256").update(data).digest("hex") !== artifact.sha256.toLowerCase()) throw new Error(`manifest hash mismatch: ${file}`)
    if (checksums.get(file) !== artifact.sha256.toLowerCase()) throw new Error(`checksum/manifest mismatch: ${file}`)
    seen.add(file)
  }
  if (release) {
    if (!fs.existsSync(path.join(dir, "sbom.cdx.json"))) throw new Error("release SBOM is missing")
    for (const file of checksums.keys()) if (!seen.has(file)) throw new Error(`checksum has no manifest entry: ${file}`)
  }
} else if (release) {
  throw new Error("release manifest is missing")
}
console.log(`verified ${lines.length} artifact(s)${signed ? " and the checksum signature" : "; no signature present"}${fs.existsSync(manifestFile) ? " with release manifest" : ""}`)
