import { describe, expect, test } from "bun:test"
import { normalizeDeveloperTerms } from "./developer.js"

describe("developer vocabulary", () => {
  test("normalises common spoken product names", () => {
    expect(normalizeDeveloperTerms("use type script and get hub with post gress")).toBe(
      "use TypeScript and GitHub with PostgreSQL",
    )
    expect(normalizeDeveloperTerms("call the api and return json")).toBe("call the API and return JSON")
    expect(normalizeDeveloperTerms("run get checkout then get commit")).toBe("run git checkout then git commit")
  })

  test("never rewrites URLs, paths or function calls", () => {
    const input = "open https://api.example.com/src/auth/login.ts and call validateUser() then use type script"
    expect(normalizeDeveloperTerms(input)).toBe(
      "open https://api.example.com/src/auth/login.ts and call validateUser() then use TypeScript",
    )
  })

  test("preserves dotted identifiers, SQL paths, domains and email addresses", () => {
    for (const input of ["open db/users.sql", "call user.api and user.orm", "open api.example.com", "mail dev@example.com"]) {
      expect(normalizeDeveloperTerms(input)).toBe(input)
    }
  })

  test("is idempotent", () => {
    const once = normalizeDeveloperTerms("type script and git hub")
    expect(normalizeDeveloperTerms(once)).toBe(once)
  })
})
