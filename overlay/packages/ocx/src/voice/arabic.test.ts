import { describe, expect, test } from "bun:test"
import { polishArabic, polishTranscript } from "./arabic.js"

describe("Arabic transcript cleanup", () => {
  test("repairs common small-model errors without translating", () => {
    expect(polishArabic("محباً هذا اختبار للتعروف على الكلام محلية  أو سيقس يعمل دون انترنت")).toBe(
      "مرحباً، هذا اختبار للتعرف على الكلام محلياً أو OCX يعمل دون إنترنت.",
    )
    expect(polishArabic("يعمل دون ان ترنت")).toBe("يعمل دون إنترنت.")
  })

  test("normalises Arabic punctuation without touching code or paths", () => {
    expect(polishArabic("شغل git checkout ثم افتح src/app.ts،وبعدها راجع api")).toBe(
      "شغل git checkout ثم افتح src/app.ts، وبعدها راجع api.",
    )
  })

  test("leaves Latin-only text alone", () => {
    expect(polishTranscript("run the tests", "en")).toBe("run the tests")
  })

  test("detects Arabic script even when the language is auto", () => {
    expect(polishTranscript("هذا اختبار بسيط", "auto")).toBe("هذا اختبار بسيط.")
  })

  test("does not add punctuation to an empty or incomplete fragment", () => {
    expect(polishArabic("")).toBe("")
    expect(polishArabic("شكراً،")).toBe("شكراً،")
  })
})
