export type CorrectionSuggestion = {
  readonly from: string
  readonly to: string
  readonly distance: number
  readonly confidence: "low" | "medium"
}

const TECHNICAL = /^(?:\d+[a-z]*|[a-z]+(?:[A-Z][a-z0-9]*)+|[A-Z][A-Z0-9_]{2,}|[a-z]+_[a-z0-9_]+)$/
const PRESERVE = /^(?:https?:\/\/|www\.|\.{0,2}\/|[A-Za-z]:\\|[\w.-]+\.(?:ts|tsx|js|jsx|py|go|rs|java|cs|rb|php|json|md|toml|yaml|yml|css|html)$)/i

export function suggestCorrections(transcript: string, known: readonly string[], limit = 12): CorrectionSuggestion[] {
  const knownSet = new Set(known)
  const tokens = [
    ...new Set(
      transcript
        .split(/\s+/)
        .map((token) => token.replace(/^[^\w@$]+|[^\w@$]+$/g, ""))
        .filter((token) => token.length >= 4 && !knownSet.has(token) && !PRESERVE.test(token)),
    ),
  ]
  const suggestions: CorrectionSuggestion[] = []
  for (const token of tokens) {
    if (!TECHNICAL.test(token) && token.length < 6) continue
    let best: { name: string; distance: number } | undefined
    for (const name of knownSet) {
      if (Math.abs(name.length - token.length) > 2) continue
      const distance = levenshtein(token, name, 2)
      if (distance > 2) continue
      if (!best || distance < best.distance) best = { name, distance }
    }
    if (!best) continue
    if (best.distance === 0) continue
    if (best.distance === 2 && token.length < 8) continue
    suggestions.push({
      from: token,
      to: best.name,
      distance: best.distance,
      confidence: best.distance === 1 ? "medium" : "low",
    })
    if (suggestions.length >= limit) break
  }
  return suggestions
}

export function applySuggestions(transcript: string, suggestions: readonly CorrectionSuggestion[]) {
  let result = transcript
  for (const suggestion of suggestions) {
    result = result.replace(new RegExp(`\\b${escape(suggestion.from)}\\b`, "g"), suggestion.to)
  }
  return result
}

function escape(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function levenshtein(a: string, b: string, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    let last = previous[0] ?? 0
    previous[0] = i
    let rowMin = previous[0] ?? 0
    for (let j = 1; j <= b.length; j++) {
      const temp = previous[j] ?? 0
      previous[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + 1,
        last + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      last = temp
      rowMin = Math.min(rowMin, previous[j] ?? 0)
    }
    if (rowMin > max) return max + 1
  }
  return previous[b.length] ?? max + 1
}
