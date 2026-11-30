import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { evaluateDependencyPolicy } from "../overlay/packages/ocx/src/security/dependency-policy"

const root = path.resolve(import.meta.dirname, "..")
const artifactsDir = path.join(root, "artifacts")
const policy = evaluateDependencyPolicy(root)
const packageByName = new Map(policy.packages.map((item) => [item.name, item]))

type BundledPackage = {
  name: string
  version: string
  license: string
  licenseStatus: string
  purl: string
  stages: { declared: boolean; resolved: boolean; imported: boolean; bundled: boolean; runtime: "unverified" }
  evidence: string[]
}

type ArtifactGraph = {
  platform: string
  directory: string
  binary: string
  metafile: string
  metafileSha256: string
  packages: BundledPackage[]
}

function sha(file: string) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")
}

function packageFromInput(input: string) {
  const normalized = input.replaceAll("\\", "/")
  const marker = "node_modules/"
  const index = normalized.lastIndexOf(marker)
  if (index < 0) return undefined
  const rest = normalized.slice(index + marker.length)
  const parts = rest.split("/")
  if (!parts[0]) return undefined
  if (parts[0].startsWith("@") && parts[1]) return `${parts[0]}/${parts[1]}`
  return parts[0]
}

function readMetafile(file: string) {
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { inputs?: Record<string, unknown> }
  return Object.keys(parsed.inputs ?? {})
}

const artifacts: ArtifactGraph[] = []
for (const entry of fs.readdirSync(artifactsDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || !entry.name.startsWith("ocx-")) continue
  const directory = path.join(artifactsDir, entry.name)
  const metafile = path.join(directory, "build-metafile.json")
  const binary = ["ocx.exe", "ocx"].map((name) => path.join(directory, "bin", name)).find((file) => fs.existsSync(file))
  if (!binary) continue
  if (!fs.existsSync(metafile)) throw new Error(`missing build metafile for ${entry.name}; rebuild with metafile support`)
  const names = new Set(readMetafile(metafile).map(packageFromInput).filter((name): name is string => Boolean(name)))
  const packages: BundledPackage[] = [...names].sort().map((name) => {
    const item = packageByName.get(name)
    const version = item?.version ?? "UNKNOWN"
    const license = item?.license ?? "UNKNOWN"
    return {
      name,
      version,
      license,
      licenseStatus: item?.licenseStatus ?? "missing",
      purl: `pkg:npm/${name.split("/").map(encodeURIComponent).join("/")}@${encodeURIComponent(version)}`,
      stages: {
        declared: Boolean(item?.evidence.some((evidence) => evidence.endsWith("package.json"))),
        resolved: Boolean(item),
        imported: item?.importEvidence === "source-import",
        bundled: true,
        runtime: "unverified",
      },
      evidence: [...(item?.evidence ?? []), ...(item?.importFiles ?? []), `bundler:${path.relative(root, metafile).replaceAll("\\", "/")}`],
    }
  })
  artifacts.push({
    platform: entry.name.replace(/^ocx-/, "").replace(/^windows-/, "win32-"),
    directory: path.relative(root, directory).replaceAll("\\", "/"),
    binary: path.relative(root, binary).replaceAll("\\", "/"),
    metafile: path.relative(root, metafile).replaceAll("\\", "/"),
    metafileSha256: sha(metafile),
    packages,
  })
}

const result = {
  format: "ocx-bundled-graph",
  version: 1,
  generatedAt: new Date().toISOString(),
  evidence: "Build metafiles emitted by Bun.build; packages are bundled inputs, not proof of invocation at runtime.",
  artifacts,
  limitations: [
    "runtime invocation is unverified; bundle presence is not proof that a package is reachable at runtime",
    "declared/resolved/imported stages are derived from manifests, installed packages and source imports",
    "a vulnerable package is not claimed exploitable and an installed package is not claimed reachable",
  ],
}
fs.writeFileSync(path.join(artifactsDir, "bundled-graph.json"), JSON.stringify(result, null, 2) + "\n")
fs.mkdirSync(path.join(root, "reports"), { recursive: true })
fs.writeFileSync(path.join(root, "reports/dependency-graph.json"), JSON.stringify(result, null, 2) + "\n")

const sbomFile = path.join(artifactsDir, "sbom.cdx.json")
if (fs.existsSync(sbomFile)) {
  const sbom = JSON.parse(fs.readFileSync(sbomFile, "utf8")) as {
    components?: Array<Record<string, any>>
    dependencies?: Array<{ ref: string; dependsOn: string[] }>
  }
  sbom.dependencies ??= []
  for (const artifact of artifacts) {
    const platform = artifact.platform
    const component = sbom.components?.find((item) => item.name === `ocx ${platform}`)
    if (!component?.["bom-ref"]) continue
    const ref = String(component["bom-ref"])
    component.properties = [...new Map([
      ...(component.properties ?? []),
      { name: "ocx:metafile", value: artifact.metafile },
      { name: "ocx:metafile-sha256", value: artifact.metafileSha256 },
      { name: "ocx:bundled-package-count", value: String(artifact.packages.length) },
    ].map((property) => [property.name, property])).values()]
    sbom.dependencies = sbom.dependencies.filter((item) => item.ref !== ref)
    sbom.dependencies.push({ ref, dependsOn: artifact.packages.map((item) => item.purl) })
  }
  fs.writeFileSync(sbomFile, JSON.stringify(sbom, null, 2) + "\n")
}
console.log(`wrote bundled graph for ${artifacts.length} artifact(s)`)
for (const artifact of artifacts) console.log(`  ${artifact.platform}: ${artifact.packages.length} bundled package(s)`)
