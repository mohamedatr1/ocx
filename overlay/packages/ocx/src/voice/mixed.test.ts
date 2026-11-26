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
    expect(normalizeMixedLanguage("افتح الكود وصلح الباگ ثم اعمل بيلد")).toBe(
      "افتح code وصلح bug ثم اعمل build",
    )
    expect(normalizeMixedLanguage("استخدم او سي اكس مع جي بي يو")).toBe("استخدم OCX مع GPU")
  })

  test("handles diacritics and alef variants", () => {
    expect(normalizeMixedLanguage("تَايِب سُكْرِيبْت")).toBe("TypeScript")
    expect(normalizeMixedLanguage("أوبن كود")).toBe("OpenCode")
  })

  test("covers Cyrillic, Greek and Devanagari technical terms", () => {
    expect(normalizeMixedLanguage("использую тайпскрипт и реакт с гитхаб")).toBe(
      "использую TypeScript и React с GitHub",
    )
    expect(normalizeMixedLanguage("χρησιμοποιώ τάιπσκριπτ και ρίακτ")).toBe(
      "χρησιμοποιώ TypeScript και React",
    )
    expect(normalizeMixedLanguage("मैं टाइपस्क्रिप्ट और रिएक्ट")).toBe("मैं TypeScript और React")
  })

  test("covers Persian and Urdu technical terms", () => {
    expect(normalizeMixedLanguage("از تایپاسکریپت و ریاکت با گیتهاب استفاده می‌کنم")).toBe(
      "از TypeScript و React با GitHub استفاده می‌کنم",
    )
    expect(normalizeMixedLanguage("میں ٹائپ اسکرپٹ اور ری ایکٹ استعمال کرتا ہوں")).toBe(
      "میں TypeScript اور React استعمال کرتا ہوں",
    )
    expect(normalizeMixedLanguage("راست")).toBe("راست")
  })

  test("accepts custom transliterations for any language", () => {
    expect(normalizeMixedLanguage("я использую my-термин", { "my-термин": "MyTerm" })).toBe(
      "я использую MyTerm",
    )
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
