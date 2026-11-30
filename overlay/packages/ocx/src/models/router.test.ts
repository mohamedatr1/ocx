import { describe, expect, test } from "bun:test"
import { routeModel } from "./router.js"
import type { ModelInfo } from "./recommend.js"

const models: ModelInfo[] = [
  { id: "small", providerID: "p", limit: { context: 32_000 }, cost: [{ input: 1, output: 2 }], capabilities: { tools: true }, enabled: true },
  { id: "large", providerID: "q", limit: { context: 256_000 }, cost: [{ input: 10, output: 20 }], capabilities: { tools: true, reasoning: true }, enabled: true },
]

describe("model routing policy", () => {
  test("routes large-context work to the large model", () => {
    expect(routeModel(models, "large-context").primary?.model).toBe("q/large")
  })

  test("honors provider deny lists and explicit overrides", () => {
    const denied = routeModel(models, "large-context", { blockedProviders: ["q"] })
    expect(denied.primary?.model).toBe("p/small")
    const override = routeModel(models, "large-context", { override: "p/small" })
    expect(override.primary?.model).toBe("p/small")
    expect(override.explanation[0]).toContain("explicit override")
  })

  test("requires measured success when a quality gate is set", () => {
    const benchmarks = [{ model: "q/large", runs: 4, successes: 3, avgLatencyMs: 100, updatedAt: "now", source: "measured" as const }]
    const decision = routeModel(models, "debugging", { minSuccessRate: 0.8, benchmarks })
    expect(decision.primary).toBeNull()
    const passing = routeModel(models, "debugging", { minSuccessRate: 0.7, benchmarks })
    expect(passing.primary?.model).toBe("q/large")
  })

  test("returns a fallback and limitations", () => {
    const decision = routeModel(models, "debugging")
    expect(decision.fallback?.model).toBeDefined()
    expect(decision.limitations.length).toBeGreaterThan(0)
    expect(decision.capabilities.find((item) => item.model === "q/large")?.reasoning).toBe(true)
  })
})


test("required capabilities prevent a silent downgrade", () => {
  const decision = routeModel([
    { id: "small", providerID: "p", limit: { context: 8_000 }, cost: [{ input: 1, output: 2 }], capabilities: { tools: false, reasoning: false }, enabled: true },
    { id: "large", providerID: "p", limit: { context: 200_000 }, cost: [{ input: 2, output: 4 }], capabilities: { tools: true, reasoning: true }, enabled: true },
  ], "architecture", { required: { tools: true, reasoning: true, minContext: 100_000 } })
  expect(decision.primary?.model).toBe("p/large")
  expect(decision.fallback).toBeNull()
  expect(decision.explanation.join(" ")).toContain("required capabilities")
})

test("returns no primary instead of swapping to an incompatible model", () => {
  const decision = routeModel([
    { id: "small", providerID: "p", limit: { context: 8_000 }, cost: [{ input: 1, output: 2 }], capabilities: { tools: false, reasoning: false }, enabled: true },
  ], "architecture", { required: { tools: true } })
  expect(decision.primary).toBeNull()
  expect(decision.fallback).toBeNull()
})
