// Whisper is trained on subtitle and video audio, so silence, noise and very
// short clips can produce a small set of stock phrases. These are safe to drop
// only when the whole utterance is boilerplate; real sentences are untouched.
const BOILERPLATE = [
  "شكرا لمشاهدة الفيديو",
  "شكراً لمشاهدة الفيديو",
  "شكرا على المشاهدة",
  "شكراً على المشاهدة",
  "اشترك في القناة",
  "اشتركوا في القناة",
  "لا تنسوا الاشتراك",
  "لا تنسى الاشتراك",
  "اشترك الآن",
  "أهلا بكم في قناتي",
  "أهلاً بكم في قناتي",
  "إلى اللقاء في الفيديو القادم",
  "مشاهدة ممتعة",
  "في أمان الله",
  "ترجمة نانسي قنقر",
  "تمت الترجمة بواسطة",
  "الترجمة من",
  "ترجمة آلية",
  "thank you for watching",
  "thanks for watching",
  "please subscribe",
  "subscribe to my channel",
  "see you next time",
  "subtitles by",
  "subtitles by amara org",
  "amara org",
  "transcribed by",
  "merci d'avoir regardé",
  "sous-titres réalisés par",
  "abonnez-vous",
]

const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g

function comparable(text: string) {
  return text
    .normalize("NFKC")
    .replace(ARABIC_MARKS, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const PHRASES = new Set(BOILERPLATE.map(comparable))

export function isKnownHallucination(text: string) {
  const value = comparable(text)
  if (!value) return false
  if (PHRASES.has(value)) return true
  // A leading Arabic conjunction is common and does not change the phrase.
  if (value.startsWith("و") && PHRASES.has(value.slice(1).trimStart())) return true
  return false
}

export function isBoilerplateOnly(text: string) {
  return isKnownHallucination(text)
}
