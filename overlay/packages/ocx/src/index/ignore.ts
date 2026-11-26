import fs from "node:fs"
import path from "node:path"
import { minimatch } from "minimatch"
import { toPosix } from "../util/fs.js"

const DEFAULT_IGNORES = [
  ".git/**",
  "**/.git/**",
  "node_modules/**",
  "**/node_modules/**",
  "dist/**",
  "**/dist/**",
  "dist-node/**",
  "build/**",
  "**/build/**",
  "target/**",
  "**/target/**",
  "vendor/**",
  "**/vendor/**",
  ".venv/**",
  "**/.venv/**",
  "venv/**",
  "__pycache__/**",
  "**/__pycache__/**",
  ".next/**",
  "**/.next/**",
  ".turbo/**",
  "**/.turbo/**",
  "coverage/**",
  "**/coverage/**",
  ".cache/**",
  "**/.cache/**",
]

export type IgnoreMatcher = {
  readonly ignores: (relativePath: string, isDirectory?: boolean) => boolean
}

type Pattern = {
  readonly value: string
  readonly negated: boolean
  readonly directoryOnly: boolean
  readonly base: boolean
}

export function createIgnore(root: string, extra: readonly string[] = []): IgnoreMatcher {
  const patterns: Pattern[] = [
    ...DEFAULT_IGNORES.map((value) => compile(value)),
    ...readIgnoreFile(path.join(root, ".gitignore")),
    ...readIgnoreFile(path.join(root, ".ocxignore")),
    ...extra.map((value) => compile(value)),
  ]
  return {
    ignores(relativePath, isDirectory = false) {
      const value = toPosix(relativePath).replace(/^\.\//, "")
      let ignored = false
      for (const pattern of patterns) {
        if (pattern.directoryOnly && !isDirectory && !value.startsWith(pattern.value.replace(/\/$/, "") + "/")) continue
        if (matches(value, pattern, isDirectory)) ignored = !pattern.negated
      }
      return ignored
    },
  }
}

function readIgnoreFile(file: string): Pattern[] {
  if (!fs.existsSync(file)) return []
  return fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => compile(line))
}

function compile(raw: string): Pattern {
  const negated = raw.startsWith("!")
  const body = (negated ? raw.slice(1) : raw).replace(/^\/+/, "")
  const directoryOnly = body.endsWith("/")
  return {
    value: body.replace(/\/+$/, ""),
    negated,
    directoryOnly,
    base: !body.slice(0, -1).includes("/"),
  }
}

function matches(relativePath: string, pattern: Pattern, isDirectory = false) {
  const value = pattern.value
  if (!value) return false
  const directoryPattern = value.endsWith("/**") ? value.slice(0, -3) : value
  if (isDirectory && minimatch(relativePath, directoryPattern, { dot: true })) return true
  if (pattern.base) {
    return minimatch(relativePath, `**/${value}/**`, { dot: true }) ||
      minimatch(relativePath, `**/${value}`, { dot: true }) ||
      minimatch(relativePath, value, { dot: true })
  }
  return minimatch(relativePath, value, { dot: true }) || minimatch(relativePath, `${value}/**`, { dot: true })
}

export function isSensitivePath(relativePath: string) {
  const value = toPosix(relativePath).toLowerCase()
  const name = value.split("/").pop() ?? value
  if (name.startsWith(".env")) return true
  if (name === ".npmrc" || name === ".netrc" || name === ".pypirc") return true
  if (name === "credentials" || name === "credentials.json" || name === "secrets.json" || name === "auth.json") return true
  if (value.endsWith(".tfstate") || value.includes("/.docker/config.json")) return true
  if (/\.(pem|key|p12|pfx|jks|keystore|kdbx|asc|gpg)$/.test(name)) return true
  if (/^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/.test(name)) return true
  if (value.includes("/.ssh/") || value.startsWith(".ssh/")) return true
  if (value.includes("/.aws/") || value.startsWith(".aws/")) return true
  if (value.includes("/.gnupg/") || value.startsWith(".gnupg/")) return true
  return false
}

const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".bmp", ".tiff", ".avif",
  ".pdf", ".zip", ".gz", ".tgz", ".bz2", ".xz", ".7z", ".rar", ".tar",
  ".mp3", ".mp4", ".mov", ".avi", ".mkv", ".wav", ".flac", ".ogg", ".webm",
  ".woff", ".woff2", ".ttf", ".otf", ".eot",
  ".so", ".dll", ".dylib", ".exe", ".bin", ".wasm", ".class", ".jar", ".o", ".a", ".lib",
  ".sqlite", ".db", ".parquet", ".arrow",
])

export function isBinaryExtension(file: string) {
  return BINARY_EXTENSIONS.has(path.extname(file).toLowerCase())
}
