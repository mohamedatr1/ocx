export type SecretSeverity = "critical" | "high" | "medium" | "low"

export type SecretRule = {
  readonly id: string
  readonly description: string
  readonly pattern: RegExp
  readonly severity: SecretSeverity
  readonly group?: number
  // Reject values that are obviously placeholders. Matching is case-insensitive.
  readonly allow?: RegExp
}

const placeholder = /^(?:example|sample|dummy|test|fake|placeholder|changeme|change-me|redacted|your[_-]|x{6,}|\*{4,}|0{6,}|\.{3,})/i
const reference = /^(?:[$%{<]|\{\{|process\.env|env\.|Deno\.env|os\.environ|getenv)/i

function isAllowed(rule: SecretRule, value: string) {
  return Boolean(rule.allow?.test(value)) || reference.test(value)
}

function rule(
  id: string,
  description: string,
  pattern: RegExp,
  severity: SecretSeverity,
  group?: number,
  allow: RegExp = placeholder,
): SecretRule {
  return { id, description, pattern, severity, group, allow }
}

// Patterns are intentionally narrow enough to avoid matching documentation placeholders.
// The scanner never prints the matched value; see redact.ts and secrets.ts.
export const SECRET_RULES: readonly SecretRule[] = [
  rule("aws-access-key", "AWS access key ID", /\b(?:AKIA|ASIA|ABIA|ACCA)[A-Z0-9]{16}\b/, "critical", undefined, /^(?:AKIAIOSFODNN7EXAMPLE|AKIAI44QH8DHBEXAMPLE|ASIAIOSFODNN7EXAMPLE)$/),
  rule(
    "aws-secret-key",
    "AWS secret access key assignment",
    /(?:aws[_-]?secret[_-]?access[_-]?key|AWS_SECRET_ACCESS_KEY)\s*[:=]\s*["']?([A-Za-z0-9/+=]{40})/,
    "critical",
    1,
  ),
  rule("github-token", "GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,255}\b/, "critical"),
  rule("github-pat", "GitHub fine-grained token", /\bgithub_pat_[A-Za-z0-9_]{60,255}\b/, "critical"),
  rule("gitlab-token", "GitLab token", /\bglpat-[A-Za-z0-9_-]{20,255}\b/, "critical"),
  rule("slack-token", "Slack token", /\bxox[baprs]-[A-Za-z0-9-]{10,255}\b/, "critical"),
  rule("slack-webhook", "Slack webhook URL", /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]{20,}/, "high"),
  rule("stripe-live", "Stripe live secret key", /\b(?:sk|rk)_live_[A-Za-z0-9]{20,255}\b/, "critical"),
  rule("stripe-test", "Stripe test secret key", /\bsk_test_[A-Za-z0-9]{20,255}\b/, "medium"),
  rule("google-api-key", "Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/, "high"),
  rule("openai-key", "OpenAI API key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,255}\b/, "critical"),
  rule("anthropic-key", "Anthropic API key", /\bsk-ant-[A-Za-z0-9_-]{32,255}\b/, "critical"),
  rule("sendgrid-key", "SendGrid API key", /\bSG\.[A-Za-z0-9_-]{16,128}\.[A-Za-z0-9_-]{16,128}\b/, "critical"),
  rule("npm-token", "npm token", /\bnpm_[A-Za-z0-9]{36,255}\b/, "critical"),
  rule("jwt", "JSON Web Token", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, "medium"),
  rule(
    "private-key",
    "Private key block",
    /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----|$)/,
    "critical",
  ),
  rule(
    "generic-secret",
    "Generic secret assignment",
    /(?:api[_-]?key|apikey|secret|token|password|passwd|pwd|client[_-]?secret)\s*[:=]\s*["']([^"'\s]{16,256})["']/i,
    "high",
    1,
  ),
  rule(
    "env-secret",
    "Secret-like environment value",
    /^[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)[A-Z0-9_]*\s*=\s*([^\s#]{16,})$/m,
    "high",
    1,
  ),
]

export type RuleMatch = { rule: SecretRule; value: string; index: number }

export function findRuleMatches(text: string, rules: readonly SecretRule[] = SECRET_RULES): RuleMatch[] {
  const matches: RuleMatch[] = []
  for (const rule of rules) {
    const base = rule.pattern.flags.replaceAll("g", "").replaceAll("d", "")
    const regex = new RegExp(rule.pattern.source, `${base}gd`)
    for (const match of text.matchAll(regex)) {
      const group = rule.group ?? 0
      const value = match[group] ?? match[0]
      if (!value) continue
      if (isAllowed(rule, value)) continue
      const index = match.indices?.[group]?.[0] ?? match.index ?? 0
      matches.push({ rule, value, index })
    }
  }
  return matches
}
