export type EvalTask = {
  readonly id: string
  readonly title: string
  readonly prompt: string
  readonly files: Readonly<Record<string, string>>
  readonly test: readonly string[]
  readonly timeoutMs: number
  readonly version: string
}

const packageJson = JSON.stringify(
  {
    name: "ocx-eval-fixture",
    private: true,
    type: "module",
    scripts: { test: "bun test" },
  },
  null,
  2,
)

export const EVAL_TASKS: readonly EvalTask[] = [
  {
    id: "typescript-add",
    version: "1",
    title: "Implement a missing TypeScript function",
    prompt: "Implement add in src/math.ts so the existing test passes. Do not change the test.",
    timeoutMs: 180_000,
    test: ["bun", "test"],
    files: {
      "package.json": packageJson,
      "src/math.ts": "export function add(a: number, b: number): number {\n  throw new Error(\"not implemented\")\n}\n",
      "test/math.test.ts":
        "import { expect, test } from \"bun:test\"\nimport { add } from \"../src/math\"\n\ntest(\"adds\", () => {\n  expect(add(2, 3)).toBe(5)\n  expect(add(-1, 1)).toBe(0)\n})\n",
    },
  },
  {
    id: "typescript-bug",
    version: "1",
    title: "Fix a validation bug",
    prompt: "Fix parsePort in src/parse.ts so invalid ports throw and valid ports return a number. Do not change the test.",
    timeoutMs: 180_000,
    test: ["bun", "test"],
    files: {
      "package.json": packageJson,
      "src/parse.ts": "export function parsePort(value: string): number {\n  return Number.parseInt(value, 10)\n}\n",
      "test/parse.test.ts":
        "import { expect, test } from \"bun:test\"\nimport { parsePort } from \"../src/parse\"\n\ntest(\"accepts valid ports\", () => {\n  expect(parsePort(\"8080\")).toBe(8080)\n})\n\ntest(\"rejects junk\", () => {\n  expect(() => parsePort(\"8080abc\")).toThrow()\n  expect(() => parsePort(\"-1\")).toThrow()\n  expect(() => parsePort(\"70000\")).toThrow()\n})\n",
    },
  },
  {
    id: "typescript-rename",
    version: "1",
    title: "Rename a symbol across files",
    prompt: "Rename getUser to fetchUser everywhere, including callers and tests. Keep behavior unchanged.",
    timeoutMs: 180_000,
    test: ["bun", "test"],
    files: {
      "package.json": packageJson,
      "src/api.ts": "export function getUser(id: string) {\n  return { id, name: \"user-\" + id }\n}\n",
      "src/app.ts": "import { getUser } from \"./api\"\n\nexport function label(id: string) {\n  return getUser(id).name\n}\n",
      "test/app.test.ts":
        "import { expect, test } from \"bun:test\"\nimport { fetchUser } from \"../src/api\"\nimport { label } from \"../src/app\"\n\ntest(\"uses the renamed export\", () => {\n  expect(fetchUser(\"1\").id).toBe(\"1\")\n  expect(label(\"2\")).toBe(\"user-2\")\n})\n",
    },
  },
  {
    id: "typescript-docs",
    version: "1",
    title: "Write requested documentation",
    prompt: "Create README.md with a 'Usage' heading and one sentence describing the project. Do not modify other files.",
    timeoutMs: 120_000,
    test: ["bun", "run", "check.ts"],
    files: {
      "package.json": packageJson,
      "src/index.ts": "export function greet(name: string) {\n  return `hello ${name}`\n}\n",
      "check.ts":
        "import { expect, test } from \"bun:test\"\nimport { readFileSync } from \"node:fs\"\n\ntest(\"readme\", () => {\n  const text = readFileSync(\"README.md\", \"utf8\")\n  expect(text).toContain(\"# Usage\")\n  expect(text.length).toBeGreaterThan(20)\n})\n",
    },
  },
]

export function findTask(id: string) {
  return EVAL_TASKS.find((task) => task.id === id)
}
