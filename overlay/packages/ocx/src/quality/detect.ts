import fs from "node:fs"
import path from "node:path"
import { readTextIfExists } from "../util/fs.js"
import { which } from "../util/process.js"

export type CheckKind = "format" | "lint" | "typecheck" | "test" | "build" | "analyze"

export type Check = {
  readonly name: string
  readonly kind: CheckKind
  readonly command: string
  readonly args: readonly string[]
  readonly source: string
  readonly fix?: { readonly command: string; readonly args: readonly string[] }
}

export type Detection = {
  readonly root: string
  readonly ecosystems: string[]
  readonly packageManager?: string
  readonly checks: Check[]
  readonly unavailable: { name: string; reason: string }[]
  readonly notes: string[]
}

export async function detectProject(root: string): Promise<Detection> {
  const resolved = path.resolve(root)
  const checks: Check[] = []
  const unavailable: { name: string; reason: string }[] = []
  const notes: string[] = []
  const ecosystems: string[] = []

  const packageJson = path.join(resolved, "package.json")
  if (fs.existsSync(packageJson)) {
    ecosystems.push("node")
    const text = await readTextIfExists(packageJson)
    if (!text) throw new Error(`${packageJson} is not readable`)
    let manifest: { scripts?: Record<string, string>; packageManager?: string } = {}
    try {
      manifest = JSON.parse(text) as typeof manifest
    } catch {
      notes.push("package.json is not valid JSON; JavaScript checks were skipped")
    }
    const scripts = manifest.scripts ?? {}
    const packageManager = detectPackageManager(resolved, manifest.packageManager)
    if (packageManager) {
      const run = (script: string): string[] => [packageManager, "run", script]
      const add = (script: string, name: string, kind: CheckKind, fixScript?: string) => {
        if (!scripts[script]) return
        if (scripts[script].includes("do not run tests from root")) return
        checks.push({
          name,
          kind,
          command: packageManager,
          args: run(script).slice(1),
          source: `package.json scripts.${script}`,
          fix: fixScript && scripts[fixScript] ? { command: packageManager, args: run(fixScript).slice(1) } : undefined,
        })
      }
      add("format:check", "format", "format")
      add("fmt:check", "format", "format")
      add("lint", "lint", "lint", "lint:fix")
      add("typecheck", "typecheck", "typecheck")
      add("test", "test", "test")
      add("build", "build", "build")
      if (!checks.some((check) => check.kind === "typecheck") && scripts.check) add("check", "check", "typecheck")
      if (!checks.some((check) => check.kind === "lint") && scripts["type-check"]) add("type-check", "typecheck", "typecheck")
      if (!checks.some((check) => check.kind === "test") && scripts["test:unit"]) add("test:unit", "unit tests", "test")
    } else {
      unavailable.push({ name: "node checks", reason: "no supported package manager or lockfile detected" })
    }
  }

  if (fs.existsSync(path.join(resolved, "pyproject.toml")) || fs.existsSync(path.join(resolved, "setup.cfg")) || fs.existsSync(path.join(resolved, "requirements.txt"))) {
    ecosystems.push("python")
    const python = which("python") ?? which("python3")
    if (!python) {
      unavailable.push({ name: "python checks", reason: "python executable not found" })
    } else {
      if (which("ruff")) {
        checks.push({ name: "ruff", kind: "lint", command: "ruff", args: ["check", "."], source: "ruff on PATH" })
      } else notes.push("ruff not found; Python lint was not scheduled")
      const hasTests = fs.existsSync(path.join(resolved, "tests")) || fs.existsSync(path.join(resolved, "test"))
      if (hasTests) {
        checks.push({ name: "pytest", kind: "test", command: python, args: ["-m", "pytest", "-q"], source: "tests directory" })
      }
      if (which("mypy") && (fs.existsSync(path.join(resolved, "mypy.ini")) || fs.existsSync(path.join(resolved, "pyproject.toml")))) {
        checks.push({ name: "mypy", kind: "typecheck", command: "mypy", args: ["."], source: "mypy configuration" })
      }
    }
  }

  if (fs.existsSync(path.join(resolved, "go.mod"))) {
    ecosystems.push("go")
    if (which("go")) {
      checks.push({ name: "go vet", kind: "analyze", command: "go", args: ["vet", "./..."], source: "go.mod" })
      checks.push({ name: "go test", kind: "test", command: "go", args: ["test", "./..."], source: "go.mod" })
    } else unavailable.push({ name: "go checks", reason: "go executable not found" })
  }

  if (fs.existsSync(path.join(resolved, "Cargo.toml"))) {
    ecosystems.push("rust")
    if (which("cargo")) {
      checks.push({ name: "cargo fmt", kind: "format", command: "cargo", args: ["fmt", "--check"], source: "Cargo.toml" })
      checks.push({ name: "cargo test", kind: "test", command: "cargo", args: ["test", "--all-targets"], source: "Cargo.toml" })
      checks.push({ name: "cargo check", kind: "typecheck", command: "cargo", args: ["check", "--all-targets"], source: "Cargo.toml" })
    } else unavailable.push({ name: "cargo checks", reason: "cargo executable not found" })
  }

  if (fs.existsSync(path.join(resolved, "pom.xml"))) {
    ecosystems.push("java")
    if (which("mvn")) checks.push({ name: "maven test", kind: "test", command: "mvn", args: ["-q", "test"], source: "pom.xml" })
    else unavailable.push({ name: "maven checks", reason: "mvn executable not found" })
  } else if (fs.existsSync(path.join(resolved, "build.gradle")) || fs.existsSync(path.join(resolved, "build.gradle.kts"))) {
    ecosystems.push("java")
    const wrapper = process.platform === "win32" ? "gradlew.bat" : "./gradlew"
    if (fs.existsSync(path.join(resolved, wrapper))) checks.push({ name: "gradle test", kind: "test", command: path.join(resolved, wrapper), args: ["test"], source: "Gradle wrapper" })
    else if (which("gradle")) checks.push({ name: "gradle test", kind: "test", command: "gradle", args: ["test"], source: "build.gradle" })
    else unavailable.push({ name: "gradle checks", reason: "Gradle wrapper and gradle executable not found" })
  }

  if (fs.readdirSync(resolved).some((file) => file.endsWith(".sln") || file.endsWith(".csproj"))) {
    ecosystems.push("dotnet")
    if (which("dotnet")) checks.push({ name: "dotnet test", kind: "test", command: "dotnet", args: ["test"], source: ".NET project" })
    else unavailable.push({ name: "dotnet checks", reason: "dotnet executable not found" })
  }

  if (fs.existsSync(path.join(resolved, "composer.json"))) {
    ecosystems.push("php")
    const text = await readTextIfExists(path.join(resolved, "composer.json"))
    const scripts = text ? (JSON.parse(text) as { scripts?: Record<string, string> }).scripts ?? {} : {}
    if (scripts.test) checks.push({ name: "composer test", kind: "test", command: "composer", args: ["test"], source: "composer.json scripts.test" })
  }

  if (ecosystems.length === 0) notes.push("no supported project ecosystem was detected")
  return {
    root: resolved,
    ecosystems,
    packageManager: ecosystems.includes("node") ? detectPackageManager(resolved) : undefined,
    checks: dedupe(checks),
    unavailable,
    notes,
  }
}

export function detectPackageManager(root: string, declared?: string) {
  if (declared) {
    const name = declared.split("@")[0]
    if (name === "bun" || name === "npm" || name === "pnpm" || name === "yarn") return name
  }
  if (fs.existsSync(path.join(root, "bun.lock")) || fs.existsSync(path.join(root, "bun.lockb"))) return "bun"
  if (fs.existsSync(path.join(root, "pnpm-lock.yaml"))) return "pnpm"
  if (fs.existsSync(path.join(root, "yarn.lock"))) return "yarn"
  if (fs.existsSync(path.join(root, "package-lock.json"))) return "npm"
  if (fs.existsSync(path.join(root, "package.json"))) return which("bun") ? "bun" : "npm"
  return undefined
}

function dedupe(checks: Check[]) {
  const seen = new Set<string>()
  return checks.filter((check) => {
    const key = [check.kind, check.command, ...check.args].join("\0")
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
