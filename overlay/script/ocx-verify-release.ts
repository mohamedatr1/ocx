#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"

const dir = path.resolve(process.argv[2] ?? "packages/cli/dist-ocx")
const publicKeyFile = process.argv[3] ?? path.join(dir, "release-signing-key.pub")
const sums = path.join(dir, "SHA256SUMS")
const signature = path.join(dir, "SHA256SUMS.sig")
if (!fs.existsSync(sums)) throw new Error(`missing ${sums}`)
const signed = fs.existsSync(signature)
if (signed && !fs.existsSync(publicKeyFile)) throw new Error(`missing public key ${publicKeyFile}`)
const lines = fs.readFileSync(sums, "utf8").split(/\r?\n/).filter(Boolean)
for (const line of lines) {
  const match = /^([0-9a-f]{64})\s{2}(.+)$/.exec(line)
  if (!match) throw new Error(`invalid checksum line: ${line}`)
  const file = path.join(dir, match[2]!)
  if (!fs.existsSync(file)) throw new Error(`missing artifact: ${file}`)
  const actual = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")
  if (actual !== match[1]) throw new Error(`checksum mismatch: ${match[2]}`)
}
if (signed) {
  const ok = crypto.verify(null, fs.readFileSync(sums), fs.readFileSync(publicKeyFile, "utf8"), Buffer.from(fs.readFileSync(signature, "utf8").trim(), "base64"))
  if (!ok) throw new Error("release checksum signature verification failed")
  console.log(`verified ${lines.length} artifact(s) and the checksum signature`)
} else {
  console.log(`verified ${lines.length} artifact checksum(s); no signature present`)
}
