import fs from "node:fs"
import path from "node:path"

export type Detection = { readonly name: string; readonly evidence: string }
export type ProjectMap = {
  readonly frameworks: readonly Detection[]
  readonly buildTools: readonly Detection[]
  readonly boundaries: readonly string[]
  readonly apiSurfaces: readonly string[]
  readonly schemaFiles: readonly string[]
  readonly deployFiles: readonly string[]
}

export type DetectorInput = {
  readonly root: string
  readonly files: readonly string[]
}

const DEPENDENCY_FRAMEWORKS: readonly [string, string][] = [
  ["next", "next"],
  ["react", "react"],
  ["solid-js", "solid"],
  ["vue", "vue"],
  ["svelte", "svelte"],
  ["@angular/core", "angular"],
  ["express", "express"],
  ["fastify", "fastify"],
  ["hono", "hono"],
  ["koa", "koa"],
  ["@nestjs/core", "nestjs"],
  ["electron", "electron"],
]

const API = /(^|\/)(api|routes|controllers)\//
const SCHEMA = /(^|\/)(schema|schemas|migrations)\/|(^|\/)(openapi|swagger)\.(?:ya?ml|json)$|\.(?:proto|graphql|gql)$/i
const DEPLOY = /^(?:Dockerfile|docker-compose\.ya?ml|fly\.toml|vercel\.json|netlify\.toml|serverless\.ya?ml|Chart\.yaml|Procfile)$|^(?:\.github\/workflows|k8s|helm|terraform|deploy)\//

/** Extensible detector table. Add a detector instead of growing projectDna heuristics. */
export const PROJECT_DETECTORS: readonly ((input: DetectorInput) => Partial<ProjectMap>)[] = [
  (input) => {
    const frameworks: Detection[] = []
    const buildTools: Detection[] = []
    const packageFile = path.join(input.root, "package.json")
    if (fs.existsSync(packageFile)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageFile, "utf8")) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> }
        const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }
        for (const [dependency, name] of DEPENDENCY_FRAMEWORKS) if (deps[dependency]) frameworks.push({ name, evidence: `package.json:${dependency}` })
        if (deps.typescript) buildTools.push({ name: "typescript", evidence: "package.json:typescript" })
        if (deps.vite) buildTools.push({ name: "vite", evidence: "package.json:vite" })
        if (deps.turbo) buildTools.push({ name: "turbo", evidence: "package.json:turbo" })
        if (pkg.scripts?.build) buildTools.push({ name: "npm-script:build", evidence: "package.json:scripts.build" })
      } catch {}
    }
    if (fs.existsSync(path.join(input.root, "bun.lock")) || fs.existsSync(path.join(input.root, "bun.lockb"))) buildTools.push({ name: "bun", evidence: "bun.lock" })
    if (fs.existsSync(path.join(input.root, "Cargo.toml"))) buildTools.push({ name: "cargo", evidence: "Cargo.toml" })
    if (fs.existsSync(path.join(input.root, "go.mod"))) buildTools.push({ name: "go", evidence: "go.mod" })
    if (fs.existsSync(path.join(input.root, "pyproject.toml"))) buildTools.push({ name: "python", evidence: "pyproject.toml" })
    return { frameworks, buildTools }
  },
  (input) => ({
    boundaries: [...new Set(input.files.map((file) => file.split("/")[0]).filter((part) => part && part !== "."))].sort(),
  }),
  (input) => ({
    apiSurfaces: input.files.filter((file) => API.test(file)).slice(0, 100),
    schemaFiles: input.files.filter((file) => SCHEMA.test(file)).slice(0, 100),
    deployFiles: input.files.filter((file) => DEPLOY.test(file)).slice(0, 100),
  }),
]

const ROOT_MAP_FILES = ["Dockerfile", "docker-compose.yml", "docker-compose.yaml", "openapi.yaml", "openapi.json", "swagger.yaml", "swagger.json", "schema.graphql", "schema.gql", "fly.toml", "vercel.json", "netlify.toml", "serverless.yml", "Procfile"]

export function detectProject(input: DetectorInput): ProjectMap {
  const files = [...input.files, ...ROOT_MAP_FILES.filter((file) => fs.existsSync(path.join(input.root, file)))]
  input = { ...input, files }
  const merged: { frameworks: Detection[]; buildTools: Detection[]; boundaries: string[]; apiSurfaces: string[]; schemaFiles: string[]; deployFiles: string[] } = {
    frameworks: [], buildTools: [], boundaries: [], apiSurfaces: [], schemaFiles: [], deployFiles: [],
  }
  for (const detector of PROJECT_DETECTORS) {
    const result = detector(input)
    for (const key of Object.keys(result) as (keyof ProjectMap)[]) {
      const value = result[key]
      if (Array.isArray(value)) {
        const target = merged[key] as unknown as { name?: string; evidence?: string }[]
        for (const item of value as never[]) {
          const exists = target.some((entry) => typeof item === "string" ? entry === item : entry.name === (item as Detection).name)
          if (!exists) (target as never[]).push(item)
        }
      }
    }
  }
  return merged
}
