import { expect, test } from "bun:test"
import { emptySnapshot, PersonalModel, WordPredictor } from "./predictor"
import { completionQuery } from "./prose"

const GITHUB = "ghp_" + "a".repeat(36)
const OPENAI = "sk-proj-" + "b".repeat(40)

test("does not learn secret-bearing prompts", () => {
  const model = new PersonalModel()
  model.observe([
    { id: "secret", text: `deploy with token ${GITHUB} and key ${OPENAI}` },
    { id: "safe", text: "please review the authentication flow" },
  ])
  const snapshot = model.snapshot()
  expect(JSON.stringify(snapshot)).not.toContain("ghp_")
  expect(JSON.stringify(snapshot)).not.toContain("sk-proj-")
  expect(snapshot.words.some(([word]) => word === "authentication")).toBe(true)
  expect(snapshot.words.some(([word]) => word === "token")).toBe(false)
})

test("does not treat ordinary technical words as secrets", () => {
  const model = new PersonalModel()
  model.observe([{ id: "words", text: "task-specific risk-averse Anastasia reviewed a veryLongTechnicalIdentifierWithoutDigits" }])
  const words = model.snapshot().words.map(([word]) => word)
  expect(words).toEqual(expect.arrayContaining(["task-specific", "risk-averse", "anastasia", "reviewed"]))
})

test("filters a long token without discarding the rest of its prompt", () => {
  const model = new PersonalModel()
  const long = "a".repeat(48)
  model.observe([{ id: "long", text: `review ${long} carefully` }])
  const snapshot = model.snapshot()
  expect(JSON.stringify(snapshot)).not.toContain(long)
  expect(snapshot.words.some(([word]) => word === "review")).toBe(true)
  expect(snapshot.words.some(([word]) => word === "carefully")).toBe(true)
})

test("filters secret-shaped entries from a previously persisted snapshot", () => {
  const model = new PersonalModel({
    ...emptySnapshot(),
    words: [[GITHUB, 2], ["review", 2]],
    bigrams: [[`${GITHUB}\0review`, 2], ["please\0review", 2]],
    trigrams: [[`please\0${GITHUB}\0review`, 2]],
  })
  const snapshot = model.snapshot()
  expect(snapshot.words).toEqual([["review", 2]])
  expect(snapshot.bigrams).toEqual([["please\0review", 2]])
  expect(snapshot.trigrams).toEqual([])
})

test("safe completions still work after privacy filtering", () => {
  const model = new PersonalModel()
  model.observe([{ id: "safe1", text: "please complete the implementation" }, { id: "safe2", text: "please complete the implementation" }])
  const predictor = new WordPredictor([])
  predictor.setPersonal(model.snapshot())
  expect(predictor.candidates(completionQuery("please comp", 11)!, 1)[0]).toMatchObject({ word: "complete" })
})
