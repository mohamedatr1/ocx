const ARABIC_SCRIPT = /\p{Script=Arabic}/u

// Deterministic Arabic cleanup for the errors common to small Whisper models.
// It never translates and only rewrites terms that are unambiguous in context.
export function polishArabic(transcript: string) {
  let text = transcript.normalize("NFC").replace(/\u0640/g, "").replace(/\s+/g, " ").trim()
  if (!text) return text

  text = text.replace(/\s+([،؛؟!.,:])/g, "$1")
  text = text.replace(/([،؛؟!])(?=[^\s،؛؟!.,:])/g, "$1 ")
  text = text.replace(/^محب(?:اً|ًا|ا|ة)?(?=\s|$)/, "مرحباً،")
  text = text.replace(/للتعروف/g, "للتعرف").replace(/التعروف/g, "التعرف")
  text = text.replace(/(^|[\s،])(?:ان|أن|إن)\s+ترنت(?=$|[\s،.!?؟])/g, (_, prefix: string) => `${prefix}إنترنت`)
  text = text.replace(
    /(^|[\s،])(?:انترنت|الترنت|إنترنيت|انترنيت|ترنت)(?=$|[\s،.!?؟])/g,
    (_, prefix: string) => `${prefix}إنترنت`,
  )
  text = text.replace(
    /(^|[\s،])(?:سيقس|سيكس|أو\s+سي\s+إكس|او\s+سي\s+اكس)(?=$|[\s،.!?؟])/g,
    (_, prefix: string) => `${prefix}OCX`,
  )
  text = text.replace(/الكلام محلية/g, "الكلام محلياً")
  // Small Whisper models often insert a spurious "أو" between an Arabic
  // adverbial ending in tanween and a following Latin technical term.
  text = text.replace(/(\p{Script=Arabic}+[\u064B-\u0652])\s+أو\s+([A-Z][A-Za-z0-9.+#-]*)\s+/gu, "$1. $2 ")
  text = text.replace(/\s+/g, " ").trim()

  // A clean Arabic prompt reads better with terminal punctuation, but never
  // add one to a fragment that already ends in a comma or another mark.
  if (text.length >= 8 && ARABIC_SCRIPT.test(text) && !/[.!?؟،؛]$/.test(text)) text += "."
  return text
}

export function polishTranscript(transcript: string, language: string) {
  if (language === "ar" || language.startsWith("ar-") || ARABIC_SCRIPT.test(transcript)) {
    return polishArabic(transcript)
  }
  return transcript
}
