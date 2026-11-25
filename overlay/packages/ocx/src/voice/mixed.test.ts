import { describe, expect, test } from "bun:test"
import { normalizeArabic, normalizeMixedLanguage } from "./mixed.js"

describe("mixed Arabic/English transcription cleanup", () => {
  test("rewrites common Arabic-script technical terms", () => {
    expect(normalizeMixedLanguage("أستخدم تايب سكريبت ورياكت مع جيت هاب")).toBe(
      "أستخدم TypeScript وReact مع GitHub",
    )
    expect(normalizeMixedLanguage("شغل بوست جريس ثم انستال الحزمة")).toBe(
      "شغل PostgreSQL ثم install الحزمة",
    )
  })

  test("handles diacritics and alef variants", () => {
    expect(normalizeMixedLanguage("تَايِب سُكْرِيبْت")).toBe("TypeScript")
    expect(normalizeMixedLanguage("أوبن كود")).toBe("OpenCode")
  })

  test("leaves ordinary Arabic and existing Latin text alone", () => {
    const arabic = "هذا اختبار بسيط للكلام"
    expect(normalizeMixedLanguage(arabic)).toBe(arabic)
    expect(normalizeMixedLanguage("OpenCode TypeScript")).toBe("OpenCode TypeScript")
    expect(normalizeMixedLanguage("جيتار")).toBe("جيتار")
  })

  test("normalizes Arabic matching forms", () => {
    expect(normalizeArabic("أَهْلاً")).toBe("اهلا")
  })
})
