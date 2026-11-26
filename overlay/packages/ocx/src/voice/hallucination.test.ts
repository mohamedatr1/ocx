import { describe, expect, test } from "bun:test"
import { isKnownHallucination, isBoilerplateOnly } from "./hallucination.js"

describe("known speech-to-text boilerplate", () => {
  test("detects Arabic subtitle and subscribe hallucinations", () => {
    expect(isKnownHallucination("شكراً لمشاهدة الفيديو")).toBe(true)
    expect(isKnownHallucination("اشتركوا في القناة")).toBe(true)
    expect(isKnownHallucination("وَشكراً لمشاهدة الفيديو.")).toBe(true)
    expect(isBoilerplateOnly("تمت الترجمة بواسطة")).toBe(true)
  })

  test("detects common English and French boilerplate", () => {
    expect(isKnownHallucination("Thank you for watching!")).toBe(true)
    expect(isKnownHallucination("Subtitles by Amara.org")).toBe(true)
    expect(isKnownHallucination("Merci d'avoir regardé")).toBe(true)
  })

  test("does not discard real speech that contains a polite word", () => {
    expect(isKnownHallucination("شكراً، الآن افتح الملف")).toBe(false)
    expect(isKnownHallucination("Thank you, now run the tests")).toBe(false)
    expect(isKnownHallucination("نحتاج إلى إنترنت")).toBe(false)
  })

  test("ignores empty and punctuation-only input", () => {
    expect(isKnownHallucination("")).toBe(false)
    expect(isKnownHallucination("...")).toBe(false)
  })
})
