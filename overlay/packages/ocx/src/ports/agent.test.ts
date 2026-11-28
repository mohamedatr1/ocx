import { expect, test } from "bun:test"
import { AGENT_ADAPTER_VERSION, assertAgentAdapter, type AgentAdapter } from "./agent.js"

test("validates a versioned agent adapter without claiming compatibility", () => {
  const adapter: AgentAdapter = {
    version: AGENT_ADAPTER_VERSION,
    id: "mock-cli",
    integration: "cli",
    capabilities: () => ({ context: true, memory: false, tools: true, approvals: false, streaming: true, verification: true }),
    start: async () => {
      throw new Error("contract test does not start an agent")
    },
  }
  expect(assertAgentAdapter(adapter)).toBe(adapter)
  expect(() => assertAgentAdapter({ ...adapter, version: 2 as never })).toThrow(/version/)
  expect(() => assertAgentAdapter({ ...adapter, integration: "universal" as never })).toThrow(/integration/)
})
