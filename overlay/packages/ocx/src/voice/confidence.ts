export type ConfidenceSegment = { readonly text: string; readonly confidence?: number }

export function tokenConfidence(tokens: { text?: string; p?: number }[] | undefined) {
  if (!tokens?.length) return undefined
  const probabilities = tokens
    .filter((token) => {
      const text = token.text ?? ""
      return typeof token.p === "number" && !/^\[_.*_\]$/.test(text) && /[\p{L}\p{N}]/u.test(text)
    })
    .map((token) => token.p as number)
  if (probabilities.length === 0) return undefined
  return probabilities.reduce((total, value) => total + value, 0) / probabilities.length
}

export function isLowConfidence(segment: ConfidenceSegment, threshold = 0.3) {
  return segment.confidence !== undefined && segment.confidence < threshold && countWords(segment.text) >= 2
}

export function combinedConfidence(segments: readonly ConfidenceSegment[]) {
  const weighted = segments.filter((segment) => segment.confidence !== undefined)
  if (weighted.length === 0) return undefined
  const words = weighted.map((segment) => Math.max(1, countWords(segment.text)))
  const total = words.reduce((sum, count) => sum + count, 0)
  return weighted.reduce((sum, segment, index) => sum + (segment.confidence ?? 0) * words[index]!, 0) / total
}

function countWords(text: string) {
  return text.match(/[\p{L}\p{M}\p{N}]+/gu)?.length ?? 0
}
