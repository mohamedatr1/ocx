const MAPPINGS: readonly { readonly pattern: RegExp; readonly replacement: string }[] = [
  { pattern: /\btype\s*script\b/gi, replacement: "TypeScript" },
  { pattern: /\bjava\s*script\b/gi, replacement: "JavaScript" },
  { pattern: /\bnode\s*js\b/gi, replacement: "Node.js" },
  { pattern: /\bnext\s*js\b/gi, replacement: "Next.js" },
  { pattern: /\breact\s*js\b/gi, replacement: "React" },
  { pattern: /\bvue\s*js\b/gi, replacement: "Vue" },
  { pattern: /\bpost\s*gres(?:s)?\b/gi, replacement: "PostgreSQL" },
  { pattern: /\bmy\s*sequel\b/gi, replacement: "MySQL" },
  { pattern: /\bgit\s*hub\b/gi, replacement: "GitHub" },
  { pattern: /\bget\s*hub\b/gi, replacement: "GitHub" },
  { pattern: /\bgit\s*lab\b/gi, replacement: "GitLab" },
  { pattern: /\bget\s+checkout\b/gi, replacement: "git checkout" },
  { pattern: /\bget\s+commit\b/gi, replacement: "git commit" },
  { pattern: /\bget\s+push\b/gi, replacement: "git push" },
  { pattern: /\bget\s+pull\b/gi, replacement: "git pull" },
  { pattern: /\bgit\s+check\s*out\b/gi, replacement: "git checkout" },
  { pattern: /\bopen\s*code\b/gi, replacement: "OpenCode" },
  { pattern: /\bvs\s*code\b/gi, replacement: "VS Code" },
  { pattern: /\bc\s*sharp\b/gi, replacement: "C#" },
  { pattern: /\bc\s*plus\s*plus\b/gi, replacement: "C++" },
  { pattern: /\bgo\s*lang\b/gi, replacement: "Go" },
  { pattern: /\bpie\s*thon\b/gi, replacement: "Python" },
  { pattern: /\bapi\b/gi, replacement: "API" },
  { pattern: /\bhttp\b/gi, replacement: "HTTP" },
  { pattern: /\bjson\b/gi, replacement: "JSON" },
  { pattern: /\byaml\b/gi, replacement: "YAML" },
  { pattern: /\bsql\b/gi, replacement: "SQL" },
  { pattern: /\bhtml\b/gi, replacement: "HTML" },
  { pattern: /\bcss\b/gi, replacement: "CSS" },
  { pattern: /\bcli\b/gi, replacement: "CLI" },
  { pattern: /\bsdk\b/gi, replacement: "SDK" },
  { pattern: /\bide\b/gi, replacement: "IDE" },
  { pattern: /\burl\b/gi, replacement: "URL" },
  { pattern: /\buri\b/gi, replacement: "URI" },
  { pattern: /\buuid\b/gi, replacement: "UUID" },
  { pattern: /\bjwt\b/gi, replacement: "JWT" },
  { pattern: /\boauth\b/gi, replacement: "OAuth" },
  { pattern: /\borm\b/gi, replacement: "ORM" },
  { pattern: /\bpr\b/gi, replacement: "PR" },
]

const PROTECTED =
  /(?:https?:\/\/[^\s]+|www\.[^\s]+|(?:[A-Za-z]:\\|\.{0,2}\/)[^\s]+|\b[\w.-]+\.(?:ts|tsx|js|jsx|py|go|rs|java|cs|rb|php|json|md|toml|yaml|yml|css|html)\b|\b[A-Za-z_$][\w$]*\(\))/gi

// Conservative, deterministic normalisation for terms that Whisper commonly
// splits or lowercases. It never changes identifiers, paths or URLs.
export function normalizeDeveloperTerms(transcript: string) {
  const protectedValues: string[] = []
  const masked = transcript.replace(PROTECTED, (value) => {
    const index = protectedValues.push(value) - 1
    return `\u0000${index}\u0000`
  })
  let result = masked
  for (const mapping of MAPPINGS) result = result.replace(mapping.pattern, mapping.replacement)
  return result.replace(/\u0000(\d+)\u0000/g, (_, index: string) => protectedValues[Number(index)] ?? "")
}
