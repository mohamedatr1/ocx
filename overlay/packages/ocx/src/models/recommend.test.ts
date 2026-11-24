import { describe, expect, test } from "bun:test"
import { recommendModels, type ModelInfo } from "./recommend.js"

const models: ModelInfo[] = [
  {
    id: "cheap",
    providerID: "p",
    name: "Cheap",
    enabled: true,
    limit: { context: 32_000 },
    cost: [{ input: 0.1, output: 0.2 }],
    capabilities: { tools: true },
  },
  {
    id: "large",
    providerID: "p",
    name: "Large",
    enabled: true,
    limit: { context: 400_000 },
    cost: [{ input: 5, output: 15 }],
    capabilities: { tools: true },
    variants: ["reasoning"],
  },
  {
    id: "hidden",
    providerID: "p",
    name: "Hidden",
    enabled: false,
    limit: { context: 1_000_000 },
    cost: [{ input: 0.01, output: 0.02 }],
    capabilities: { tools: true },
  },
]

describe("model recommendations", () => {
  test("prefers context for large-context tasks and excludes disabled models", () => {
    const result = recommendModels(models, "large-context")
    expect(result[0]?.model).toBe("p/large")
    expect(result.some((item) => item.model === "p/hidden")).toBe(false)
  })

  test("prefers cost for explanations", () => {
    const result = recommendModels(models, "explanation")
    expect(result[0]?.model).toBe("p/cheap")
  })

  test("honors a user profile and explains it", () => {
    const result = recommendModels(models, "tests", { profiles: { tests: ["p/large"] } })
    expect(result[0]?.model).toBe("p/large")
    expect(result[0]?.reasons[0]).toBe("user profile preference")
  })

  test("labels cost as an estimate and never fabricates it", () => {
    const result = recommendModels([{ id: "unknown", providerID: "p", name: "Unknown" }], "refactoring")
    expect(result[0]?.estimatedCostUsd).toBeNull()
    expect(result[0]?.costBasis).toBe("unavailable")
  })
})
