import path from "node:path"
import { parse } from "@babel/parser"
import { toPosix } from "../util/fs.js"

export type SymbolKind = "function" | "class" | "interface" | "type" | "enum" | "const" | "method" | "struct" | "trait" | "module" | "unknown"

export type ExtractedSymbol = {
  readonly name: string
  readonly kind: SymbolKind
  readonly line: number
  readonly exported: boolean
  readonly confidence: "confirmed"
}

export type ExtractedImport = {
  readonly specifier: string
  readonly line: number
  readonly kind: "import" | "export" | "require" | "use"
}

export type ExtractedCall = {
  readonly name: string
  readonly line: number
}

export type ExtractedFile = {
  readonly language: string
  readonly symbols: ExtractedSymbol[]
  readonly imports: ExtractedImport[]
  readonly calls: ExtractedCall[]
  readonly tokens: Map<string, { count: number; firstLine: number }>
}

const DEFINITIONS: Record<string, { kind: SymbolKind; pattern: RegExp }[]> = {
  typescript: [
    { kind: "class", pattern: /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/ },
    { kind: "function", pattern: /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/ },
    { kind: "interface", pattern: /^\s*(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/ },
    { kind: "type", pattern: /^\s*(?:export\s+)?type\s+([A-Za-z_$][\w$]*)\s*=/ },
    { kind: "enum", pattern: /^\s*(?:export\s+)?(?:const\s+)?enum\s+([A-Za-z_$][\w$]*)/ },
    { kind: "const", pattern: /^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\(|function\b)/ },
    { kind: "const", pattern: /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/ },
  ],
  python: [
    { kind: "function", pattern: /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/ },
    { kind: "class", pattern: /^\s*class\s+([A-Za-z_]\w*)/ },
  ],
  go: [
    { kind: "function", pattern: /^\s*func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*\(/ },
    { kind: "struct", pattern: /^\s*type\s+([A-Za-z_]\w*)\s+struct\b/ },
    { kind: "interface", pattern: /^\s*type\s+([A-Za-z_]\w*)\s+interface\b/ },
    { kind: "type", pattern: /^\s*type\s+([A-Za-z_]\w*)\s+/ },
  ],
  rust: [
    { kind: "function", pattern: /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:unsafe\s+)?fn\s+([A-Za-z_]\w*)/ },
    { kind: "struct", pattern: /^\s*(?:pub(?:\([^)]*\))?\s+)?struct\s+([A-Za-z_]\w*)/ },
    { kind: "enum", pattern: /^\s*(?:pub(?:\([^)]*\))?\s+)?enum\s+([A-Za-z_]\w*)/ },
    { kind: "trait", pattern: /^\s*(?:pub(?:\([^)]*\))?\s+)?trait\s+([A-Za-z_]\w*)/ },
    { kind: "type", pattern: /^\s*(?:pub(?:\([^)]*\))?\s+)?type\s+([A-Za-z_]\w*)/ },
    { kind: "module", pattern: /^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+([A-Za-z_]\w*)/ },
  ],
  java: [
    { kind: "class", pattern: /^\s*(?:public\s+|private\s+|protected\s+)?(?:abstract\s+|final\s+|sealed\s+)?class\s+([A-Za-z_]\w*)/ },
    { kind: "interface", pattern: /^\s*(?:public\s+|private\s+|protected\s+)?interface\s+([A-Za-z_]\w*)/ },
    { kind: "enum", pattern: /^\s*(?:public\s+|private\s+|protected\s+)?enum\s+([A-Za-z_]\w*)/ },
    { kind: "type", pattern: /^\s*(?:public\s+|private\s+|protected\s+)?record\s+([A-Za-z_]\w*)/ },
  ],
  csharp: [
    { kind: "class", pattern: /^\s*(?:public\s+|private\s+|protected\s+|internal\s+)?(?:abstract\s+|sealed\s+|partial\s+)?class\s+([A-Za-z_]\w*)/ },
    { kind: "interface", pattern: /^\s*(?:public\s+|private\s+|protected\s+|internal\s+)?interface\s+([A-Za-z_]\w*)/ },
    { kind: "struct", pattern: /^\s*(?:public\s+|private\s+|protected\s+|internal\s+)?(?:readonly\s+)?struct\s+([A-Za-z_]\w*)/ },
    { kind: "enum", pattern: /^\s*(?:public\s+|private\s+|protected\s+|internal\s+)?enum\s+([A-Za-z_]\w*)/ },
    { kind: "type", pattern: /^\s*(?:public\s+|private\s+|protected\s+|internal\s+)?record\s+([A-Za-z_]\w*)/ },
  ],
  ruby: [
    { kind: "function", pattern: /^\s*def\s+(?:self\.)?([A-Za-z_]\w*[?!=]?)/ },
    { kind: "class", pattern: /^\s*class\s+([A-Z]\w*)/ },
    { kind: "module", pattern: /^\s*module\s+([A-Z]\w*)/ },
  ],
  php: [
    { kind: "function", pattern: /^\s*(?:public\s+|private\s+|protected\s+|static\s+)*function\s+([A-Za-z_]\w*)/ },
    { kind: "class", pattern: /^\s*(?:abstract\s+|final\s+)?class\s+([A-Za-z_]\w*)/ },
    { kind: "interface", pattern: /^\s*interface\s+([A-Za-z_]\w*)/ },
    { kind: "trait", pattern: /^\s*trait\s+([A-Za-z_]\w*)/ },
  ],
  cpp: [
    { kind: "class", pattern: /^\s*(?:template\s*<[^>]*>\s*)?class\s+([A-Za-z_]\w*)/ },
    { kind: "struct", pattern: /^\s*(?:template\s*<[^>]*>\s*)?struct\s+([A-Za-z_]\w*)/ },
    { kind: "enum", pattern: /^\s*enum(?:\s+class)?\s+([A-Za-z_]\w*)/ },
  ],
}

const KEYWORDS = new Set([
  "if", "else", "for", "while", "return", "function", "class", "const", "let", "var", "import", "export",
  "from", "default", "async", "await", "new", "this", "self", "super", "try", "catch", "finally", "throw",
  "typeof", "instanceof", "in", "of", "switch", "case", "break", "continue", "do", "yield", "static", "public",
  "private", "protected", "interface", "type", "enum", "struct", "trait", "impl", "fn", "pub", "use", "mod",
  "def", "class", "module", "package", "func", "go", "defer", "select", "chan", "map", "range", "namespace",
  "using", "void", "int", "string", "bool", "boolean", "number", "any", "unknown", "never", "null",
  "undefined", "true", "false", "void", "string", "number", "object", "this", "and", "or", "not", "is",
])

export function detectLanguage(file: string): string | undefined {
  const extension = path.extname(file).toLowerCase()
  if ([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].includes(extension)) return "typescript"
  if ([".py", ".pyi"].includes(extension)) return "python"
  if (extension === ".go") return "go"
  if (extension === ".rs") return "rust"
  if (extension === ".java") return "java"
  if (extension === ".cs") return "csharp"
  if (extension === ".rb") return "ruby"
  if (extension === ".php") return "php"
  if ([".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".hh"].includes(extension)) return "cpp"
  return undefined
}

function parseCalls(content: string): ExtractedCall[] {
  let ast: unknown
  try {
    ast = parse(content, {
      sourceType: "unambiguous",
      errorRecovery: true,
      plugins: ["typescript", "jsx", "decorators-legacy"],
    })
  } catch {
    return []
  }
  const calls: ExtractedCall[] = []
  const seen = new Set<string>()
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") return
    const value = node as Record<string, unknown>
    if ((value.type === "CallExpression" || value.type === "OptionalCallExpression" || value.type === "NewExpression") && value.callee) {
      const callee = value.callee as Record<string, unknown>
      const name =
        callee.type === "Identifier"
          ? callee.name
          : callee.type === "MemberExpression" && callee.property && (callee.property as Record<string, unknown>).type === "Identifier"
            ? (callee.property as Record<string, unknown>).name
            : undefined
      if (typeof name === "string" && /^[A-Za-z_$][\w$]*$/.test(name)) {
        const line = ((value.loc as { start?: { line?: number } } | undefined)?.start?.line ?? 0) | 0
        const key = `${name}:${line}`
        if (!seen.has(key)) {
          seen.add(key)
          calls.push({ name, line })
        }
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "loc" || key === "start" || key === "end" || key === "tokens" || key === "comments") continue
      if (Array.isArray(child)) for (const item of child) visit(item)
      else if (child && typeof child === "object") visit(child)
    }
  }
  visit(ast)
  return calls
}

export function extractFile(file: string, content: string): ExtractedFile {
  const language = detectLanguage(file) ?? "unknown"
  const lines = content.split(/\r?\n/)
  const symbols: ExtractedSymbol[] = []
  const imports: ExtractedImport[] = []
  const definitions = DEFINITIONS[language] ?? []

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? ""
    for (const definition of definitions) {
      const match = definition.pattern.exec(line)
      if (!match?.[1]) continue
      const exported = /\bexport\b|\bpub\b|\bpublic\b/.test(line) || language === "go" && /^[A-Z]/.test(match[1])
      symbols.push({ name: match[1], kind: definition.kind, line: index + 1, exported, confidence: "confirmed" })
      break
    }
    if (language === "typescript") {
      const imported = /^\s*import\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/.exec(line)
      if (imported?.[1]) imports.push({ specifier: imported[1], line: index + 1, kind: "import" })
      const exported = /^\s*export\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s+["']([^"']+)["']/.exec(line)
      if (exported?.[1]) imports.push({ specifier: exported[1], line: index + 1, kind: "export" })
      const required = /\brequire\s*\(\s*["']([^"']+)["']\s*\)/.exec(line)
      if (required?.[1]) imports.push({ specifier: required[1], line: index + 1, kind: "require" })
      continue
    }
    if (language === "python") {
      const from = /^\s*from\s+([.\w]+)\s+import\s+/.exec(line)
      if (from?.[1]) imports.push({ specifier: from[1], line: index + 1, kind: "import" })
      const plain = /^\s*import\s+([.\w]+)/.exec(line)
      if (plain?.[1]) imports.push({ specifier: plain[1], line: index + 1, kind: "import" })
      continue
    }
    if (language === "go") {
      const quoted = /"([^"]+)"/.exec(line)
      if (quoted?.[1] && (line.trim().startsWith("\"") || line.includes("import"))) {
        imports.push({ specifier: quoted[1], line: index + 1, kind: "import" })
      }
      continue
    }
    if (language === "rust") {
      const used = /^\s*(?:pub\s+)?use\s+([^;]+);/.exec(line)
      if (used?.[1]) imports.push({ specifier: used[1].trim(), line: index + 1, kind: "use" })
      continue
    }
    if (language === "java" || language === "csharp") {
      const imported = /^\s*import\s+([\w.]+);/.exec(line) ?? /^\s*using\s+([\w.]+);/.exec(line)
      if (imported?.[1]) imports.push({ specifier: imported[1], line: index + 1, kind: "import" })
      continue
    }
    if (language === "ruby") {
      const required = /^\s*require(?:_relative)?\s+["']([^"']+)["']/.exec(line)
      if (required?.[1]) imports.push({ specifier: required[1], line: index + 1, kind: "import" })
      continue
    }
    if (language === "php") {
      const used = /^\s*use\s+([\w\\]+)/.exec(line)
      if (used?.[1]) imports.push({ specifier: used[1], line: index + 1, kind: "use" })
    }
  }

  const tokens = new Map<string, { count: number; firstLine: number }>()
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? ""
    for (const match of line.matchAll(/\b[A-Za-z_$][A-Za-z0-9_$]*\b/g)) {
      const name = match[0]
      if (KEYWORDS.has(name) || name.length < 3) continue
      const existing = tokens.get(name)
      if (existing) existing.count++
      else tokens.set(name, { count: 1, firstLine: index + 1 })
    }
  }

  return { language, symbols, imports, calls: language === "typescript" || language === "javascript" ? parseCalls(content) : [], tokens }
}

export function resolveImport(importer: string, specifier: string, files: ReadonlySet<string>): string | undefined {
  if (specifier.startsWith(".")) {
    const base = path.posix.normalize(path.posix.join(path.posix.dirname(toPosix(importer)), specifier))
    const candidates = [
      base,
      `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}.mjs`, `${base}.cjs`,
      `${base}.py`, `${base}.go`, `${base}.rs`, `${base}.java`, `${base}.cs`, `${base}.rb`, `${base}.php`,
      `${base}/index.ts`, `${base}/index.tsx`, `${base}/index.js`, `${base}/index.jsx`,
      `${base}/__init__.py`, `${base}/mod.rs`,
    ]
    return candidates.find((candidate) => files.has(candidate))
  }
  if (specifier.startsWith("crate::")) {
    const rest = specifier.slice("crate::".length).replaceAll("::", "/")
    const candidates = [`src/${rest}.rs`, `src/${rest}/mod.rs`]
    return candidates.find((candidate) => files.has(candidate))
  }
  return undefined
}
