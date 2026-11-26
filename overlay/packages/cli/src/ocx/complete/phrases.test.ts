import { expect, test } from "bun:test"
import { developerFrequencies } from "./developer"
import { withPhrasePrior } from "./phrases"
import { emptySnapshot, WordPredictor } from "./predictor"
import { completionQuery, proseGrammar } from "./prose"
import { frequencies } from "./words"

const predictor = new WordPredictor([...frequencies, ...developerFrequencies], proseGrammar)
predictor.setPersonal(withPhrasePrior(emptySnapshot()))

function nextWord(text: string) {
  return predictor.candidates(completionQuery(text, text.length)!, 1)[0]
}

test("predicts the next word from bundled prompt phrases without history", () => {
  expect(nextWord("I want ")).toMatchObject({ word: "to", next: true })
  expect(nextWord("I need ")).toMatchObject({ word: "to", next: true })
  expect(nextWord("run the ")).toMatchObject({ word: "tests", next: true })
  expect(nextWord("make sure ")).toMatchObject({ word: "the", next: true })
  expect(nextWord("show me ")).toMatchObject({ word: "the", next: true })
  expect(nextWord("fix the ")).toMatchObject({ next: true })
})

test("completes a phrase after the user picks the suggested next word", () => {
  const first = nextWord("I want ")!
  const text = `I want ${first.suffix} `
  expect(nextWord(text)?.word).toBeDefined()
})

test("merging phrase evidence leaves learned history intact", () => {
  const learned = { ...emptySnapshot(), words: [["tests", 3]] as [string, number][], seen: ["prompt"] }
  const merged = withPhrasePrior(learned)
  expect(merged.words).toEqual(learned.words)
  expect(merged.seen).toEqual(learned.seen)
  expect(merged.bigrams.length).toBeGreaterThan(0)
})
