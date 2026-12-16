#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

/**
 * Dumps every non-ignored project file (code, docs, config, patches) into a
 * single Markdown file. `git ls-files --cached --others --exclude-standard`
 * defines the file set, so caches, build output, and vendored `upstream/`
 * never enter the dump. Binary assets and oversized generated files are
 * skipped and reported at the end.
 */

const root = path.resolve(import.meta.dirname, "..")
const args = process.argv.slice(2)

if (args.includes("--help") || args.includes("-h")) {
  console.log(`usage: bun run scripts/dump-project.ts [--out <file>] [--max-file-bytes <n>]

  --out <file>            output path, relative to the repo root (default: all_project.md)
  --max-file-bytes <n>    skip individual files larger than n bytes (default: 524288)`)
  process.exit(0)
}

function flag(name: string): string | undefined {
  const index = args.indexOf(name)
  if (index >= 0) return args[index + 1]
  const inline = args.find((arg) => arg.startsWith(`${name}=`))
  return inline?.slice(name.length + 1)
}

const output = path.resolve(root, flag("--out") ?? "all_project.md")
const maxFileBytes = Number(flag("--max-file-bytes") ?? 512 * 1024)
if (!Number.isFinite(maxFileBytes) || maxFileBytes <= 0) throw new Error("--max-file-bytes must be a positive number")

const skipExtensions: Record<string, true> = {
  ".png": true, ".jpg": true, ".jpeg": true, ".gif": true, ".webp": true, ".ico": true, ".bmp": true, ".tiff": true,
  ".ttf": true, ".otf": true, ".woff": true, ".woff2": true, ".eot": true,
  ".zip": true, ".gz": true, ".tgz": true, ".tar": true, ".bz2": true, ".xz": true, ".7z": true, ".rar": true,
  ".pdf": true, ".jar": true, ".wasm": true, ".so": true, ".dylib": true, ".dll": true, ".exe": true, ".bin": true,
  ".mp3": true, ".wav": true, ".ogg": true, ".mp4": true, ".mov": true, ".webm": true,
  ".sqlite": true, ".db": true, ".jks": true, ".keystore": true, ".class": true,
}
const skipNames: Record<string, true> = {
  "all_project.md": true,
  "bun.lock": true,
  "bun.lockb": true,
  "package-lock.json": true,
  "pnpm-lock.yaml": true,
  "yarn.lock": true,
}
const skipPrefixes = ["node_modules/", ".git/", ".cache/", "upstream/", "artifacts/", "install/", "dist/", "dist-node/", ".turbo/"]

const languages: Record<string, string> = {
  ".ts": "ts", ".tsx": "tsx", ".js": "js", ".jsx": "jsx", ".mjs": "js", ".cjs": "js",
  ".json": "json", ".jsonc": "jsonc", ".md": "markdown", ".mdx": "mdx",
  ".yml": "yaml", ".yaml": "yaml", ".toml": "toml", ".xml": "xml", ".html": "html", ".css": "css",
  ".sh": "bash", ".bash": "bash", ".ps1": "powershell", ".bat": "bat", ".cmd": "bat",
  ".kt": "kotlin", ".kts": "kotlin", ".java": "java", ".gradle": "groovy",
  ".py": "python", ".rs": "rust", ".go": "go", ".c": "c", ".h": "c", ".cpp": "cpp", ".hpp": "cpp",
  ".patch": "diff", ".diff": "diff", ".sql": "sql", ".txt": "text", ".lock": "text",
  ".editorconfig": "ini", ".gitignore": "gitignore", ".gitattributes": "gitattributes",
}
const dotLanguages: Record<string, string> = {
  ".editorconfig": "ini",
  ".gitignore": "gitignore",
  ".gitattributes": "gitattributes",
  ".ocxsecretignore": "gitignore",
}

function skippedReason(file: string): string | undefined {
  const base = path.basename(file)
  if (path.resolve(root, file) === output) return "output file"
  if (skipNames[base]) return "lockfile or generated dump"
  if (skipPrefixes.some((prefix) => file.startsWith(prefix))) return "cache or build output"
  const extension = path.extname(base).toLowerCase()
  if (skipExtensions[extension]) return "binary asset"
  return undefined
}

function listFiles(): string[] {
  const result = Bun.spawnSync({
    cmd: ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  })
  if (result.exitCode !== 0) throw new Error(`git ls-files failed: ${result.stderr.toString().trim()}`)
  const files = new Set(result.stdout.toString().split("\0").filter(Boolean))
  files.delete(path.relative(root, output).split(path.sep).join("/"))
  return [...files].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

const skipped: Array<{ file: string; reason: string }> = []
const documents: Array<{ file: string; content: string; bytes: number }> = []
let binaryDetected = 0

for (const file of listFiles()) {
  const reason = skippedReason(file)
  if (reason) {
    skipped.push({ file, reason })
    continue
  }
  const absolute = path.join(root, file)
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    skipped.push({ file, reason: "missing from working tree" })
    continue
  }
  const size = fs.statSync(absolute).size
  if (size > maxFileBytes) {
    skipped.push({ file, reason: `larger than ${formatBytes(maxFileBytes)}` })
    continue
  }
  const buffer = fs.readFileSync(absolute)
  if (buffer.subarray(0, 8192).includes(0)) {
    skipped.push({ file, reason: "binary content" })
    binaryDetected++
    continue
  }
  let content: string
  try {
    content = new TextDecoder("utf-8", { fatal: true }).decode(buffer)
  } catch {
    skipped.push({ file, reason: "invalid UTF-8" })
    binaryDetected++
    continue
  }
  documents.push({ file, content, bytes: buffer.length })
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
}

function fenceFor(content: string): string {
  let longest = 0
  for (const match of content.matchAll(/`+/g)) longest = Math.max(longest, match[0].length)
  return "`".repeat(Math.max(3, longest + 1))
}

type Directory = { dirs: Map<string, Directory>; files: string[] }

function buildTree(files: string[]): Directory {
  const tree: Directory = { dirs: new Map(), files: [] }
  for (const file of files) {
    const parts = file.split("/")
    let node = tree
    for (const part of parts.slice(0, -1)) {
      let child = node.dirs.get(part)
      if (!child) {
        child = { dirs: new Map(), files: [] }
        node.dirs.set(part, child)
      }
      node = child
    }
    node.files.push(parts[parts.length - 1]!)
  }
  return tree
}

function renderTree(directory: Directory, prefix: string, lines: string[]): void {
  const entries = [
    ...[...directory.dirs.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, dir]) => ({ name, dir })),
    ...directory.files.sort().map((name) => ({ name, dir: undefined })),
  ]
  entries.forEach((entry, index) => {
    const last = index === entries.length - 1
    lines.push(`${prefix}${last ? "└── " : "├── "}${entry.name}${entry.dir ? "/" : ""}`)
    if (entry.dir) renderTree(entry.dir, prefix + (last ? "    " : "│   "), lines)
  })
}

const head = Bun.spawnSync({ cmd: ["git", "rev-parse", "--short", "HEAD"], cwd: root, stdout: "pipe" }).stdout.toString().trim()
const totalBytes = documents.reduce((sum, document) => sum + document.bytes, 0)
const treeLines: string[] = ["."]
renderTree(buildTree(documents.map((document) => document.file)), "", treeLines)

const lines: string[] = [
  `# ocx-standalone project dump`,
  "",
  `Generated on ${new Date().toISOString()} by \`scripts/dump-project.ts\` from git ${head ? `\`${head}\`` : "(no commit)"}.`,
  `Regenerate with \`bun run dump\`.`,
  "",
  `**${documents.length} files · ${formatBytes(totalBytes)}** — source, docs, config, patches, and reports.`,
  `Caches, vendored upstream, build output, binaries, and files larger than ${formatBytes(maxFileBytes)} are excluded.`,
  "",
  "## File tree",
  "",
  "```text",
  ...treeLines,
  "```",
  "",
  "## Files",
  "",
]

for (const document of documents) {
  const extension = path.extname(document.file).toLowerCase()
  const base = path.basename(document.file)
  const language = languages[extension] ?? dotLanguages[base] ?? "text"
  const fence = fenceFor(document.content)
  lines.push(`### ${document.file}`, "", `${fence}${language}`, document.content.replace(/\r?\n$/, ""), fence, "")
}

if (skipped.length > 0) {
  lines.push("## Skipped", "", "| File | Reason |", "| --- | --- |")
  for (const entry of skipped) lines.push(`| \`${entry.file}\` | ${entry.reason} |`)
  lines.push("")
}

fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, lines.join("\n"))
console.log(`wrote ${path.relative(root, output) || output}: ${documents.length} files, ${formatBytes(totalBytes)}, ${skipped.length} skipped`)
if (binaryDetected > 0) console.log(`${binaryDetected} binary files skipped`)
