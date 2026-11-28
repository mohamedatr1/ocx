import { expect, test } from "bun:test"
import { ProcessAgentAdapter } from "./process-agent.js"

test("process adapter streams parsed events and reports completion", async () => {
  const adapter = new ProcessAgentAdapter({
    id: "fake-cli",
    command: () => [process.execPath, "-e", 'console.log(JSON.stringify({type:"text",text:"hello"})); console.log(JSON.stringify({type:"done"}))'],
  })
  const session = await adapter.start({ task: "ignored", directory: process.cwd() })
  const events = []
  for await (const event of session.events()) events.push(event)
  expect(events).toContainEqual({ type: "text", text: "hello" })
  expect(events.at(-1)).toEqual({ type: "done", outcome: "succeeded" })
  await session.close()
})
