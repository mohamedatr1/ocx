import { describe, expect, test } from "bun:test"
import { redactRequest, redactSecrets } from "../src/plugin/ocx-egress.js"

const github = "ghp_" + "a".repeat(36)

describe("pre-provider egress redaction", () => {
  test("removes high-confidence secrets from JSON and text bodies", async () => {
    const request = new Request("https://provider.example/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ content: `token ${github}` }] }),
    })
    const redacted = await redactRequest(request)
    const body = await redacted.text()
    expect(body).not.toContain(github)
    expect(body).toContain("[REDACTED:github-token]")
  })

  test("does not rewrite binary or compressed payloads", async () => {
    const binary = new Request("https://provider.example/v1/image", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: new Uint8Array([1, 2, 3]),
    })
    expect(await redactRequest(binary)).toBe(binary)
  })

  test("does not rewrite body-signed provider requests", async () => {
    const signed = new Request("https://provider.example/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-amz-content-sha256": "signed" },
      body: JSON.stringify({ content: github }),
    })
    expect(await redactRequest(signed)).toBe(signed)
  })

  test("leaves placeholders and ordinary prose unchanged", () => {
    expect(redactSecrets('api_key = "example-password-value"')).toBe('api_key = "example-password-value"')
    expect(redactSecrets("hello world")).toBe("hello world")
  })
})
