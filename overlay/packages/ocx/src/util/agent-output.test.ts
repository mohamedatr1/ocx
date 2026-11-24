import { describe, expect, test } from "bun:test"
import { parseAgentMetrics } from "./agent-output.js"

describe("agent metrics parsing", () => {
  test("sums explicit token and cost fields from step events", () => {
    const output = [
      JSON.stringify({ type: "step_finish", part: { tokens: { input: 10, output: 2 }, cost: 0.001 } }),
      "not json",
      JSON.stringify({ type: "step_finish", part: { tokens: { input: 5, output: 3 }, cost: 0 } }),
    ].join("\n")
    expect(parseAgentMetrics(output)).toEqual({ tokens: { input: 15, output: 5 }, costUsd: 0.001 })
  })

  test("returns null instead of estimating", () => {
    expect(parseAgentMetrics('{"type":"text","part":{"text":"OK"}}')).toEqual({ tokens: null, costUsd: null })
  })
})
