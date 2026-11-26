import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { resolvePaths } from "../paths.js"
import { projectVocabulary, promptForLanguage, vocabularyPrompt } from "./vocabulary.js"

const root = fs.mkdtempSync(path.join(os.homedir(), ".ocx-vocabulary-"))
const paths = resolvePaths({ OCX_DATA_DIR: path.join(root, "data"), OCX_CONFIG_DIR: path.join(root, "config") }, root)
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

describe("project vocabulary", () => {
  test("returns no terms without an index or source files", async () => {
    expect(await projectVocabulary(paths, root)).toEqual([])
  })

  test("falls back to a bounded repository scan without an index", async () => {
    fs.writeFileSync(path.join(root, "package.json"), '{"name":"fixture"}\n')
    fs.mkdirSync(path.join(root, "src", "auth"), { recursive: true })
    fs.writeFileSync(
      path.join(root, "src", "auth", "login.ts"),
      "export function validateUser() { return true }\n",
    )
    const terms = await projectVocabulary(paths, root)
    expect(terms).toContain("src/auth/login.ts")
    expect(terms).toContain("validateUser")
  })

  test("uses project terms for English and a concise mixed prompt for Arabic", () => {
    const project = ["src/auth/login.ts", "validateUser"]
    const custom = ["OpenCode"]
    expect(promptForLanguage("en", project, custom)).toContain("src/auth/login.ts")
    const arabic = promptForLanguage("ar", project, custom)
    expect(arabic).toContain("English technical terms")
    expect(arabic).toContain("do not translate them into Arabic")
    // A long English list biases Whisper away from the Arabic audio.
    expect(arabic).not.toContain("src/auth/login.ts")
    expect(arabic).not.toContain("validateUser")
  })

  test("builds a bounded, unique prompt", () => {
    const prompt = vocabularyPrompt(["src/auth/login.ts", "validateUser", "validateUser", "OpenCode"])
    expect(prompt).toContain("src/auth/login.ts")
    expect(prompt).toContain("validateUser")
    expect(prompt).toContain("OpenCode")
    expect(prompt?.length).toBeLessThanOrEqual(800)
    expect(vocabularyPrompt([])).toBeUndefined()
  })
})
