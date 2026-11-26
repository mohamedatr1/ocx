import { expect, test } from "bun:test"
import { developerFrequencies } from "./developer"
import { WordPredictor } from "./predictor"
import { completionQuery, proseGrammar } from "./prose"
import { frequencies } from "./words"

const predictor = new WordPredictor([...frequencies, ...developerFrequencies], proseGrammar)

test("cold-start completion ranks common software-prompt words", () => {
  for (const [prefix, word] of [
    ["impl", "implement"],
    ["refac", "refactor"],
    ["comp", "complete"],
    ["crea", "create"],
    ["conf", "config"],
    ["midd", "middleware"],
  ] as const) {
    const query = completionQuery(prefix, prefix.length)!
    expect(predictor.candidates(query, 1)[0]).toMatchObject({ word, suffix: word.slice(prefix.length) })
  }
  const dependency = completionQuery("depen", 5)!
  expect(["dependency", "dependencies"]).toContain(predictor.candidates(dependency, 1)[0]?.word)
})
