import { expect, test } from "bun:test"
import { learningAllowed } from "./learning-store"

test("records a disabled interval instead of backfilling it", () => {
  expect(learningAllowed(100, undefined, undefined, undefined)).toBe(true)
  expect(learningAllowed(100, 200, undefined, undefined)).toBe(false)
  expect(learningAllowed(250, 200, 300, 400)).toBe(true)
  expect(learningAllowed(350, 200, 300, 400)).toBe(false)
  expect(learningAllowed(450, 200, 300, 400)).toBe(true)
})
