import { expect, test } from "bun:test"
import { selectHierarchical } from "./hierarchy.js"
import { compressSession } from "./compression.js"

test("hierarchical selection prefers L1 and admits required evidence", () => {
  const result = selectHierarchical([
    { id: "l3", source: "file", level: "L3", text: "deep detail", score: 1 },
    { id: "l1", source: "summary", level: "L1", text: "project summary", score: 0.1 },
    { id: "req", source: "test", level: "L3", text: "required test", required: true },
  ], 100)
  expect(result.items.some((item) => item.id === "l1")).toBe(true)
  expect(result.items.some((item) => item.id === "req")).toBe(true)
  expect(result.level).toBe("L3")
})

test("compression keeps unverified claims out of completed", () => {
  const summary = compressSession([
    { role: "user", text: "ship it", kind: "objective" },
    { role: "assistant", text: "tests passed", kind: "completed", verified: true, files: ["a.ts"] },
    { role: "assistant", text: "probably fixed", kind: "completed", verified: false },
    { role: "tool", text: "bun test", kind: "test", verified: true },
  ])
  expect(summary.completed).toEqual(["tests passed"])
  expect(summary.unverified).toContain("probably fixed")
  expect(summary.files).toEqual(["a.ts"])
})
