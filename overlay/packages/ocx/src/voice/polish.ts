const TECHNICAL_PATTERNS = [
  /https?:\/\/[^\s]+/g,
  /(?:[A-Za-z]:\\|\.{0,2}\/)[^\s]+/g,
  /\b[\w.+-]+@[\w.-]+\.\w+\b/g,
  /\b[A-Z]{2,}[A-Z0-9_-]*\b/g,
  /\b[A-Za-z][A-Za-z0-9]*(?:[._/-][A-Za-z0-9]+)+\b/g,
  /\b[A-Za-z0-9_-]*[_\d][A-Za-z0-9_-]*\b/g,
  /\b[a-z]+[A-Z][A-Za-z0-9]*\b/g,
  /\b[A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*\b/g,
]

const LANGUAGE_NAMES: Record<string, string> = {
  ar: "Arabic",
  en: "English",
  fr: "French",
  de: "German",
  es: "Spanish",
  it: "Italian",
  pt: "Portuguese",
  tr: "Turkish",
  fa: "Persian",
  ur: "Urdu",
  ru: "Russian",
  hi: "Hindi",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
}

const REFUSAL =
  /^(?:i(?:'m| am) sorry|i (?:cannot|can't|can not)|as an ai|sorry[, ]|لا يمكنني|لا أستطيع|عذراً، لا|آسف، لا|بالتأكيد، إليك|إليك النص)/i

export class PolishRejected extends Error {
  readonly code = "polish-rejected"
}

export function technicalTokens(transcript: string, extra: readonly string[] = []) {
  const tokens = new Set<string>()
  for (const match of transcript.matchAll(/`([^`]+)`/g)) {
    const token = match[1]?.trim()
    if (token) tokens.add(token)
  }
  for (const pattern of TECHNICAL_PATTERNS) {
    for (const match of transcript.matchAll(pattern)) {
      const token = match[0]?.replace(/[.,;:!?،؛]+$/, "").trim()
      if (token && token.length <= 160) tokens.add(token)
    }
  }
  for (const term of extra) {
    const value = term.trim()
    if (value && transcript.includes(value)) tokens.add(value)
  }
  return [...tokens]
    .filter((token) => !/^[.,:;!?،؛]+$/.test(token))
    .sort((left, right) => right.length - left.length || left.localeCompare(right))
}

export function buildPolishPrompt(
  transcript: string,
  language: string,
  requiredTokens: readonly string[] = [],
) {
  const languageName = LANGUAGE_NAMES[language] ?? language
  const required = requiredTokens.length
    ? `These exact tokens occur in the transcript and must appear unchanged in your output:\n${requiredTokens.map((token) => `- ${token}`).join("\n")}\n`
    : ""
  return `You are a meticulous speech-to-text editor for technical dictation in ${languageName}.

Correct recognition errors only. Do not rewrite, summarize, translate, or add content.

Rules:
- Return only the corrected transcript. No preamble, quotes, markdown, labels, or explanation.
- Correct spelling, grammar, punctuation, spacing, and obvious ASR errors.
- Do not translate. Keep the speaker's language and meaning. Do not turn a statement into an answer.
- Preserve every code identifier, file path, URL, command, number, acronym, and Latin technical term exactly.
- Never replace a technical term with a synonym or delete it.
- Do not add words, facts, or ideas that were not spoken.
- Use the language's normal punctuation.
- If the transcript is already correct, return it unchanged.
${required}
TRANSCRIPT:
<<<
${transcript}
>>>`
}

export function validatePolish(original: string, candidate: string, requiredTokens: readonly string[] = []) {
  let text = candidate.replace(/\u200b|\ufeff/g, "").trim()
  if (!text) throw new PolishRejected("AI returned an empty transcript")

  const fenced = text.match(/```(?:[A-Za-z0-9_-]+)?\s*\n?([\s\S]*?)\n?```/)
  if (fenced?.[1]) text = fenced[1].trim()

  for (let index = 0; index < 4; index++) {
    const stripped = text
      .replace(/^(?:corrected(?: transcript)?|polished(?: transcript)?|final(?: transcript)?)\s*:\s*/i, "")
      .replace(/^(?:النص المصحح|النص المعالج|النص النهائي)\s*:\s*/i, "")
      .replace(/^(?:بالتأكيد|بالطبع|حسناً|حسنا)[،,]\s*/i, "")
      .trim()
    if (stripped === text) break
    text = stripped
  }

  const quoted = text.match(/^["“«']([\s\S]*)["”»']$/)
  if (quoted?.[1]) text = quoted[1].trim()
  text = text.replace(/\n{3,}/g, "\n\n").trim()

  if (!text) throw new PolishRejected("AI returned an empty transcript")
  if (REFUSAL.test(text)) throw new PolishRejected("AI refused to clean the transcript")
  if (/^#{1,6}\s/m.test(text) || /^\s*[-*]\s+/m.test(text)) {
    throw new PolishRejected("AI returned formatted notes instead of a transcript")
  }
  if (/\b(?:here is|note:|ملاحظة:|شرح:)/i.test(text)) {
    throw new PolishRejected("AI returned commentary instead of a transcript")
  }
  const limit = Math.max(600, original.length * 2 + 200)
  if (text.length > limit) throw new PolishRejected("AI output is too long to be a cleanup of the transcript")
  if (original.length >= 160 && text.length < original.length * 0.25) {
    throw new PolishRejected("AI output dropped too much of the transcript")
  }
  if (/\p{Script=Arabic}/u.test(original) && languageIsArabicOnly(original) && !/\p{Script=Arabic}/u.test(text)) {
    throw new PolishRejected("AI translated the Arabic transcript instead of cleaning it")
  }
  const missing = requiredTokens.filter((token) => !text.includes(token))
  if (missing.length > 0) {
    throw new PolishRejected(`AI output lost required technical terms: ${missing.slice(0, 5).join(", ")}`)
  }
  return text
}

function languageIsArabicOnly(text: string) {
  return /\p{Script=Arabic}/u.test(text) && !/\p{Script=Latin}/u.test(text)
}
