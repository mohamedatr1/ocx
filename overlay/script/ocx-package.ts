#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { parseJsonc } from "../packages/ocx/src/util/json"
import { VOICE_MODELS } from "../packages/ocx/src/voice/models"
import { WHISPER_ENGINES } from "../packages/ocx/src/voice/engine"

const root = path.resolve(import.meta.dirname, "..")
const dist = path.resolve(root, optionalArg("--dir") ?? "packages/cli/dist-ocx")
const ocxPackage = JSON.parse(fs.readFileSync(path.join(root, "packages/ocx/package.json"), "utf8")) as { version: string }
const cliPackage = JSON.parse(fs.readFileSync(path.join(root, "packages/cli/package.json"), "utf8")) as { version: string }
const lockText = fs.readFileSync(path.join(root, "bun.lock"), "utf8")
const lock = parseJsonc<{ packages?: Record<string, unknown[]> }>(lockText, "bun.lock")

if (!fs.existsSync(dist)) throw new Error(`build directory does not exist: ${dist}`)
const artifacts = fs
  .readdirSync(dist, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => {
    const directory = path.join(dist, entry.name)
    const binary = ["ocx.exe", "ocx"].map((name) => path.join(directory, "bin", name)).find((file) => fs.existsSync(file))
    if (!binary) return undefined
    const data = fs.readFileSync(binary)
    const hash = new Bun.CryptoHasher("sha256").update(data).digest("hex")
    const [, os = entry.name, arch = "unknown", ...rest] = entry.name.split("-")
    const platform = `${os === "windows" ? "win32" : os}-${arch}${rest.length > 0 ? `-${rest.join("-")}` : ""}`
    return {
      platform,
      file: path.relative(dist, binary).replaceAll("\\", "/"),
      size: data.byteLength,
      sha256: hash,
      path: path.relative(root, binary).replaceAll("\\", "/"),
    }
  })
  .filter((artifact): artifact is NonNullable<typeof artifact> => Boolean(artifact))

if (artifacts.length === 0) throw new Error(`no ocx binaries found under ${dist}`)
fs.writeFileSync(
  path.join(dist, "SHA256SUMS"),
  artifacts.map((artifact) => `${artifact.sha256}  ${artifact.file}`).join("\n") + "\n",
)
const manifest = {
  format: "ocx-release-manifest",
  version: 1,
  name: "ocx",
  ocxVersion: ocxPackage.version,
  upstreamVersion: cliPackage.version,
  generatedAt: new Date().toISOString(),
  buildCommit: process.env.OCX_BUILD_COMMIT ?? process.env.GITHUB_SHA ?? "local",
  artifacts,
}
fs.writeFileSync(path.join(dist, "release-manifest.json"), JSON.stringify(manifest, null, 2) + "\n")
fs.writeFileSync(path.join(dist, "sbom.cdx.json"), JSON.stringify(cyclonedx(lock, ocxPackage.version, artifacts), null, 2) + "\n")

function readKey(value: string | undefined) {
  if (!value) return undefined
  if (value.includes("BEGIN ")) return value
  return fs.existsSync(value) ? fs.readFileSync(value, "utf8") : value
}

const signingKey = readKey(process.env.OCX_RELEASE_SIGNING_KEY)
if (process.env.OCX_RELEASE_REQUIRE_SIGNING === "1" && !signingKey) {
  throw new Error("OCX_RELEASE_REQUIRE_SIGNING=1 but OCX_RELEASE_SIGNING_KEY is not configured")
}

const base = process.env.OCX_RELEASE_BASE_URL?.replace(/\/+$/, "")
if (base) {
  const url = new URL(base)
  if (url.protocol !== "https:") throw new Error("OCX_RELEASE_BASE_URL must use HTTPS")
  // Update artifacts are flat, unique files so a GitHub release can serve them
  // without directory paths. The release manifest keeps its nested layout for
  // installers.
  const updateDir = path.join(dist, "update-assets")
  fs.mkdirSync(updateDir, { recursive: true })
  const update = {
    format: "ocx-update-manifest",
    version: 1,
    versionName: ocxPackage.version,
    channel: process.env.OCX_RELEASE_CHANNEL ?? "stable",
    artifacts: artifacts.map((artifact) => {
      const file = `ocx-${artifact.platform}${path.extname(artifact.file)}`
      fs.copyFileSync(path.resolve(dist, artifact.file), path.join(updateDir, file))
      return {
        platform: artifact.platform,
        url: `${base}/${file}`,
        sha256: artifact.sha256,
        size: artifact.size,
        file,
      }
    }),
  }
  let signature: string | undefined
  if (signingKey) {
    signature = crypto.sign(null, Buffer.from(JSON.stringify(update)), signingKey).toString("base64")
  }
  fs.writeFileSync(path.join(dist, "update-manifest.json"), JSON.stringify({ ...update, signature }, null, 2) + "\n")
}

if (signingKey) {
  const sums = fs.readFileSync(path.join(dist, "SHA256SUMS"))
  fs.writeFileSync(path.join(dist, "SHA256SUMS.sig"), crypto.sign(null, sums, signingKey).toString("base64") + "\n")
  const publicKey =
    readKey(process.env.OCX_RELEASE_PUBLIC_KEY) ?? crypto.createPublicKey(signingKey).export({ type: "spki", format: "pem" }).toString()
  fs.writeFileSync(path.join(dist, "release-signing-key.pub"), publicKey)
}

if (process.argv.includes("--verify")) {
  const hostPlatform = `${process.platform === "win32" ? "win32" : process.platform}-${process.arch}`
  for (const artifact of artifacts) {
    if (artifact.platform !== hostPlatform) continue
    const binary = path.resolve(dist, artifact.file)
    const result = Bun.spawnSync({ cmd: [binary, "version", "--json"], stdout: "pipe", stderr: "pipe", timeout: 30_000 })
    if (result.exitCode !== 0) throw new Error(`artifact failed --version: ${artifact.file}`)
    const parsed = JSON.parse(new TextDecoder().decode(result.stdout)) as { ocx?: string; upstream?: string }
    if (parsed.ocx !== ocxPackage.version) throw new Error(`artifact ${artifact.file} reported OCX ${parsed.ocx}`)
    if (parsed.upstream !== cliPackage.version) throw new Error(`artifact ${artifact.file} reported upstream ${parsed.upstream}`)
  }
}

console.log(`packaged ${artifacts.length} artifact(s) in ${path.relative(root, dist)}`)
for (const artifact of artifacts) console.log(`  ${artifact.platform}  ${artifact.size} bytes  ${artifact.sha256}`)

function optionalArg(name: string) {
  return process.argv.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1)
}

function cyclonedx(lock: { packages?: Record<string, unknown[]> }, ocxVersion: string, artifacts: { platform: string; file: string; size: number; sha256: string }[]) {
  const components: Record<string, unknown>[] = []
  const seen = new Set<string>()
  const add = (component: Record<string, unknown> & { purl?: string; name: string; version: string }) => {
    const key = component.purl ?? `${component.name}@${component.version}`
    if (seen.has(key)) return
    seen.add(key)
    components.push({ ...component, "bom-ref": key })
  }
  for (const entry of Object.values(lock.packages ?? {})) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string") continue
    const spec = entry[0]
    const split = spec.lastIndexOf("@")
    if (split <= 0) continue
    const name = spec.slice(0, split)
    const version = spec.slice(split + 1)
    if (!version || version.startsWith("workspace:") || version.startsWith("catalog:")) continue
    add({
      type: "library",
      name,
      version,
      purl: `pkg:npm/${name.split("/").map(encodeURIComponent).join("/")}@${encodeURIComponent(version)}`,
    })
  }
  for (const artifact of artifacts) {
    add({
      type: "application",
      name: `ocx ${artifact.platform}`,
      version: ocxVersion,
      hashes: [{ alg: "SHA-256", content: artifact.sha256 }],
      properties: [{ name: "ocx:file", value: artifact.file }, { name: "ocx:size", value: String(artifact.size) }],
    })
  }
  for (const model of VOICE_MODELS) {
    add({
      type: "data",
      name: `whisper.cpp model ${model.id}`,
      version: "pinned",
      hashes: [{ alg: "SHA-256", content: model.sha256 }],
      licenses: [{ license: { name: model.license } }],
      externalReferences: [{ type: "distribution", url: model.url }],
    })
  }
  for (const engine of WHISPER_ENGINES) {
    add({
      type: "application",
      name: `whisper.cpp CLI ${engine.version} ${engine.platform}`,
      version: engine.version,
      hashes: [{ alg: "SHA-256", content: engine.sha256 }],
      licenses: [{ license: { name: "MIT" } }],
      externalReferences: [{ type: "distribution", url: engine.url }],
    })
  }
  const ordered = components.toSorted((a, b) => String(a["bom-ref"]).localeCompare(String(b["bom-ref"])))
  const digest = crypto.createHash("sha256").update(JSON.stringify(ordered)).digest("hex")
  return {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    serialNumber: `urn:uuid:${digest.slice(0, 8)}-${digest.slice(8, 12)}-${digest.slice(12, 16)}-${digest.slice(16, 20)}-${digest.slice(20, 32)}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      component: { type: "application", name: "ocx", version: ocxVersion },
      tools: [{ vendor: "OCX", name: "ocx-package", version: "1" }],
    },
    components: ordered,
  }
}
