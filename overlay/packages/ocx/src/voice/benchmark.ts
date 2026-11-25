export type BenchmarkSample = {
  readonly id: string
  readonly audio: string
  readonly text: string
  readonly language: string
  readonly category?: string
  readonly prompt?: string
}

export type BenchmarkSampleResult = {
  readonly id: string
  readonly language: string
  readonly category: string
  readonly reference: string
  readonly hypothesis: string
  readonly wer: number
  readonly cer: number
  readonly identifierAccuracy: number
  readonly latencyMs: number
  readonly audioMs: number
}

export type BenchmarkAggregate = {
  readonly samples: number
  readonly wer: number
  readonly cer: number
  readonly identifierAccuracy: number
  readonly latencyMs: number
  readonly audioMs: number
  readonly realtimeFactor: number
}

export type BenchmarkSummary = {
  readonly overall: BenchmarkAggregate
  readonly byLanguage: Record<string, BenchmarkAggregate>
  readonly byCategory: Record<string, BenchmarkAggregate>
  readonly results: readonly BenchmarkSampleResult[]
}

const TECHNICAL =
  /(?:[A-Za-z]:\\[^\s,;:]+|(?:\.{0,2}\/)[^\s,;:]+|\b[\w.-]+\.(?:ts|tsx|js|jsx|py|go|rs|java|cs|rb|php|json|md|toml|yaml|yml|css|html)\b|\b[A-Za-z_$][\w$]*\(\)|\b(?:[a-z]+(?:[A-Z][a-z0-9]*)+|[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)+|[a-z]+_[a-z0-9_]+|[A-Z][A-Z0-9_]{2,})\b)/g

const KNOWN_TERMS = [
  "TypeScript",
  "JavaScript",
  "Node.js",
  "Next.js",
  "React",
  "Vue",
  "PostgreSQL",
  "MySQL",
  "GitHub",
  "GitLab",
  "OpenCode",
  "Bun",
  "Python",
  "Go",
  "C#",
  "C++",
  "API",
  "HTTP",
  "JSON",
  "YAML",
  "SQL",
  "HTML",
  "CSS",
  "CLI",
  "SDK",
  "IDE",
  "URL",
  "URI",
  "UUID",
  "JWT",
  "OAuth",
  "ORM",
  "PR",
  "npm install",
  "git checkout",
  "git commit",
  "git push",
  "git pull",
] as const

export function normalizeText(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .trim()
}

export function words(text: string) {
  const normalized = normalizeText(text)
  return normalized ? normalized.split(/\s+/) : []
}

export function wordErrorRate(reference: string, hypothesis: string) {
  const expected = words(reference)
  const actual = words(hypothesis)
  if (expected.length === 0) return actual.length === 0 ? 0 : 1
  return distance(expected, actual) / expected.length
}

export function characterErrorRate(reference: string, hypothesis: string) {
  const expected = [...normalizeText(reference).replace(/\s+/g, "")]
  const actual = [...normalizeText(hypothesis).replace(/\s+/g, "")]
  if (expected.length === 0) return actual.length === 0 ? 0 : 1
  return distance(expected, actual) / expected.length
}

export function extractTechnicalTerms(reference: string) {
  const terms = new Set<string>()
  for (const match of reference.matchAll(TECHNICAL)) {
    const value = match[0]
    if (value && value.length >= 3) terms.add(value)
  }
  for (const term of KNOWN_TERMS) {
    if (reference.includes(term)) terms.add(term)
  }
  return [...terms]
}

export function identifierAccuracy(reference: string, hypothesis: string) {
  const terms = extractTechnicalTerms(reference)
  if (terms.length === 0) return 1
  return terms.filter((term) => hypothesis.includes(term)).length / terms.length
}

export function summarize(results: readonly BenchmarkSampleResult[]): BenchmarkSummary {
  return {
    overall: aggregate(results),
    byLanguage: group(results, (result) => result.language),
    byCategory: group(results, (result) => result.category),
    results,
  }
}

function aggregate(results: readonly BenchmarkSampleResult[]): BenchmarkAggregate {
  const samples = results.length
  if (samples === 0) return { samples: 0, wer: 0, cer: 0, identifierAccuracy: 0, latencyMs: 0, audioMs: 0, realtimeFactor: 0 }
  const total = results.reduce(
    (sum, result) => ({
      wer: sum.wer + result.wer,
      cer: sum.cer + result.cer,
      identifierAccuracy: sum.identifierAccuracy + result.identifierAccuracy,
      latencyMs: sum.latencyMs + result.latencyMs,
      audioMs: sum.audioMs + result.audioMs,
    }),
    { wer: 0, cer: 0, identifierAccuracy: 0, latencyMs: 0, audioMs: 0 },
  )
  return {
    samples,
    wer: total.wer / samples,
    cer: total.cer / samples,
    identifierAccuracy: total.identifierAccuracy / samples,
    latencyMs: total.latencyMs,
    audioMs: total.audioMs,
    realtimeFactor: total.audioMs === 0 ? 0 : total.latencyMs / total.audioMs,
  }
}

function group(results: readonly BenchmarkSampleResult[], key: (result: BenchmarkSampleResult) => string) {
  const grouped: Record<string, BenchmarkSampleResult[]> = {}
  for (const result of results) {
    const value = key(result)
    grouped[value] ??= []
    grouped[value].push(result)
  }
  return Object.fromEntries(Object.entries(grouped).map(([value, entries]) => [value, aggregate(entries)]))
}

function distance<T>(expected: readonly T[], actual: readonly T[]) {
  const previous = Array.from({ length: actual.length + 1 }, (_, index) => index)
  for (let i = 1; i <= expected.length; i++) {
    let last = previous[0] ?? 0
    previous[0] = i
    for (let j = 1; j <= actual.length; j++) {
      const temp = previous[j] ?? 0
      previous[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + 1,
        last + (expected[i - 1] === actual[j - 1] ? 0 : 1),
      )
      last = temp
    }
  }
  return previous[actual.length] ?? expected.length
}
