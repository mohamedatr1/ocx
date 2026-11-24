import { describe, expect, test } from "bun:test"
import { detectLanguage, extractFile, resolveImport } from "./symbols.js"

describe("symbol extraction", () => {
  test("extracts TypeScript declarations and imports", () => {
    const content = [
      'import { add } from "./math"',
      'import type { X } from "pkg"',
      "export class UserService {",
      "  getUser() {}",
      "}",
      "export interface User { id: string }",
      "export type ID = string",
      "export enum Role { Admin }",
      "export function load(id: string) { return id }",
      "const handler = async () => 1",
    ].join("\n")
    const result = extractFile("src/user.ts", content)
    expect(result.language).toBe("typescript")
    expect(result.symbols.map((symbol) => symbol.name)).toContain("UserService")
    expect(result.symbols.map((symbol) => symbol.name)).toContain("User")
    expect(result.symbols.map((symbol) => symbol.name)).toContain("load")
    expect(result.imports.map((item) => item.specifier)).toContain("./math")
    expect(result.imports.map((item) => item.specifier)).toContain("pkg")
  })

  test("extracts Python, Go and Rust declarations", () => {
    expect(extractFile("a.py", "class Foo:\n    pass\n\ndef bar():\n    pass\nfrom .mod import x").symbols.map((s) => s.name)).toEqual(["Foo", "bar"])
    expect(extractFile("a.go", "package a\n\ntype Server struct {}\n\nfunc Start() {}").symbols.map((s) => s.name)).toEqual(["Server", "Start"])
    expect(extractFile("a.rs", "pub struct Config {}\n\npub fn load() {}").symbols.map((s) => s.name)).toEqual(["Config", "load"])
  })

  test("resolves relative imports against the indexed file set", () => {
    const files = new Set(["src/math.ts", "src/index.ts", "src/nested/mod.py", "src/nested/__init__.py"])
    expect(resolveImport("src/index.ts", "./math", files)).toBe("src/math.ts")
    expect(resolveImport("src/index.ts", "./nested/mod", files)).toBe("src/nested/mod.py")
    expect(resolveImport("src/index.ts", "react", files)).toBeUndefined()
  })

  test("detects languages by extension", () => {
    expect(detectLanguage("a.tsx")).toBe("typescript")
    expect(detectLanguage("a.py")).toBe("python")
    expect(detectLanguage("a.txt")).toBeUndefined()
  })
})
