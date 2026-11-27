import { describe, expect, test } from "bun:test"
import { redact, redactDeep, fingerprint } from "./redact.js"
import { scanText } from "./secrets.js"

const AWS = "AKIA" + "IOSFODNN7EXAMPLQ"
const GITHUB = "ghp_" + "a".repeat(36)
const PASSWORD = "correct-horse-" + "battery-staple-123"

describe("secret redaction", () => {
  test("removes detected values from text", () => {
    const text = `aws=${AWS}\ngithub=${GITHUB}\npassword = "${PASSWORD}"`
    const output = redact(text)
    expect(output).not.toContain(AWS)
    expect(output).not.toContain(GITHUB)
    expect(output).not.toContain(PASSWORD)
    expect(output).toContain("[REDACTED:aws-access-key]")
    expect(output).toContain("[REDACTED:github-token]")
  })

  test("redacts an entire private-key block, not only its header", () => {
    const body = "MIIE" + "a".repeat(80)
    const begin = "-----BEGIN RSA " + "PRIVATE KEY-----"
    const end = "-----END RSA " + "PRIVATE KEY-----"
    const text = `${begin}\n${body}\n${end}`
    const output = redact(text)
    expect(output).not.toContain(body)
    expect(output).toContain("[REDACTED:private-key]")
  })

  test("preserves object structure", () => {
    const value = { a: AWS, nested: { token: GITHUB }, list: [PASSWORD], count: 2, flag: false }
    const result = redactDeep(value) as typeof value
    expect(result.count).toBe(2)
    expect(result.flag).toBe(false)
    expect(result.list).toHaveLength(1)
    expect(JSON.stringify(result)).not.toContain(AWS)
    expect(JSON.stringify(result)).not.toContain(GITHUB)
  })

  test("findings report location and a fingerprint but never the value", () => {
    const text = "line one\nconst token = 'ghp_" + "b".repeat(36) + "'\n"
    const findings = scanText(text, "fixture.ts")
    expect(findings).toHaveLength(1)
    expect(findings[0]?.rule).toBe("github-token")
    expect(findings[0]?.line).toBe(2)
    expect(findings[0]?.fingerprint).toBe(fingerprint("ghp_" + "b".repeat(36)))
    expect(JSON.stringify(findings)).not.toContain("ghp_")
  })

  test("deterministic fuzz never leaks a matched secret value", () => {
    let seed = 0x5eed
    const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0)
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    for (let index = 0; index < 200; index++) {
      const length = 36 + (next() % 40)
      let value = "ghp_"
      for (let offset = 0; offset < length; offset++) value += alphabet[next() % alphabet.length]
      const output = redact(`prefix ${value} suffix`)
      expect(output).not.toContain(value)
      expect(output).toContain("[REDACTED:github-token]")
    }
  })

  test("ignores obvious placeholders", () => {
    expect(scanText('password = "example-password-value"', "x")).toHaveLength(0)
    expect(scanText('api_key = "your_api_key_here_12345"', "x")).toHaveLength(0)
  })
})
