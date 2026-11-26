import { expect, test } from "bun:test"
import { PersonalModel, WordPredictor } from "./predictor"
import { maskShell, shellGrammar, shellWords } from "./shell"
import { completionQuery } from "./prose"

test("masks quoted, credential-bearing and token-shaped shell input", () => {
  expect(maskShell("curl -u user:pass https://example.com").trim()).toBe("")
  expect(maskShell("mysql -psecret db").trim()).toBe("")
  expect(maskShell("export TOKEN=ghp_" + "a".repeat(36)).trim()).toBe("")
  expect(maskShell('echo "secret value"')).not.toContain("secret value")
})

test("keeps ordinary shell commands and extracts command words", () => {
  expect(maskShell("git status --short | head")).toContain("git status")
  expect(shellWords("git checkout main").map((word) => word.text)).toEqual(["git", "checkout", "main"])
})

test("learns shell commands only after repeated evidence and completes them", () => {
  const model = new PersonalModel(undefined, shellGrammar)
  model.observe([{ id: "a", text: "git checkout main" }, { id: "b", text: "git checkout main" }])
  const predictor = new WordPredictor([], shellGrammar)
  predictor.setPersonal(model.snapshot())
  expect(predictor.candidates(completionQuery("git ch", 6)!, 1)[0]).toMatchObject({ word: "checkout" })
})

test("does not learn a secret-bearing shell command", () => {
  const model = new PersonalModel(undefined, shellGrammar)
  model.observe([{ id: "a", text: "curl -u user:pass https://example.com" }])
  expect(model.snapshot().words).toEqual([])
  expect(JSON.stringify(model.snapshot())).not.toContain("pass")
})
