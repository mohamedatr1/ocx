import { expect, test } from "bun:test"
import { nextPromptSuggestion, type PromptMessage } from "./suggest"

const user = (text: string): PromptMessage => ({ type: "user", text })
const assistant = (text: string, tools: NonNullable<PromptMessage["content"]> = []): PromptMessage => ({
  type: "assistant",
  content: [{ type: "text", text }, ...tools],
})

test("turns an offer into the offered action instead of always agreeing", () => {
  expect(nextPromptSuggestion([user("fix the bug"), assistant("I found two possible fixes. Would you like me to apply the smaller one?")])).toBe("Apply the smaller one")
  expect(nextPromptSuggestion([user("run the tests"), assistant("Should I commit the changes?")])).toBe("Commit the changes")
  expect(nextPromptSuggestion([user("add tests"), assistant("Would you like me to run the tests?")])).toBe("Run the tests")
  expect(nextPromptSuggestion([user("add tests"), assistant("All tests passed. Would you like me to update the docs?")])).toBe("Update the docs")
  expect(nextPromptSuggestion([user("add tests"), assistant("- Would you like me to review the diff?")])).toBe("Review the diff")
  expect(nextPromptSuggestion([user("continue"), assistant("Would you like me to proceed?")])).toBe("Continue")
  expect(nextPromptSuggestion([user("anything else?"), assistant("Can I help with anything else?")])).toBe("No, that's all for now")
  expect(nextPromptSuggestion([user("clean up"), assistant("Would you like me to delete all generated files?")])).toBe("Review the proposed change")
  expect(nextPromptSuggestion([user("reset"), assistant("Should I purge the cache and wipe the database?")])).toBe("Review the proposed change")
  expect(nextPromptSuggestion([user("stop it"), assistant("Would you like me to kill the process?")])).toBe("Review the proposed change")
})

test("answers different question shapes instead of repeating the same phrase", () => {
  expect(nextPromptSuggestion([user("what is wrong?"), assistant("Which approach should I take?\n")])).toBe("Use the recommended approach")
  expect(nextPromptSuggestion([user("fix it"), assistant("Does this look right?")])).toBe("Yes, looks good")
  expect(nextPromptSuggestion([user("fix it"), assistant("Is this correct?")])).toBe("Yes, that's correct")
  expect(nextPromptSuggestion([user("fix it"), assistant("Does it work now?")])).toBe("Yes, it works")
  expect(nextPromptSuggestion([user("fix it"), assistant("What do you think?")])).toBe("Looks good")
  expect(nextPromptSuggestion([user("continue"), assistant("What should I do next?")])).toBe("Continue")
})

test("turns failing checks and errors into a concrete fix", () => {
  const failedTest = { type: "tool", name: "bash", state: { status: "error", input: { command: "bun test" } } }
  const failedBuild = { type: "tool", name: "bash", state: { status: "error", input: { command: "bun run build" } } }
  expect(nextPromptSuggestion([user("implement it"), assistant("The test run failed.", [failedTest])])).toBe("Fix the failing tests")
  expect(nextPromptSuggestion([user("implement it"), assistant("The build failed.", [failedBuild])])).toBe("Fix the failing checks")
  expect(nextPromptSuggestion([user("fix it"), assistant("Something went wrong.", [{ type: "tool", name: "bash", state: { status: "error" } }])])).toBe("Investigate the error")
})

test("suggests review after edits and commit after successful tests", () => {
  const edit = { type: "tool", name: "edit", state: { status: "completed", input: {} } }
  expect(nextPromptSuggestion([user("add a flag"), assistant("Updated src/main.ts.", [edit])])).toBe("Review the changes")
  expect(nextPromptSuggestion([user("add a flag"), assistant("All tests passed.")])).toBe("Commit the changes")
})

test("uses the last request when the assistant has only a summary", () => {
  expect(nextPromptSuggestion([user("review the auth module"), assistant("The module is consistent.")])).toBe("Apply the review findings")
  expect(nextPromptSuggestion([user("why does the cache miss?"), assistant("The key changes every request.")])).toBe("Give me an example")
  expect(nextPromptSuggestion([user("run the tests"), assistant("They pass.")])).toBe("Run the tests")
  expect(nextPromptSuggestion([user("hello"), assistant("Hi.")])).toBe("Continue")
})

test("handles an empty conversation and a user-only conversation", () => {
  expect(nextPromptSuggestion([])).toBe("Continue")
  expect(nextPromptSuggestion([user("fix the failing tests")])).toBe("Verify the fix")
})
