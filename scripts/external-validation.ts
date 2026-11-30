#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

type Status = "ready" | "blocked" | "partial"
type Check = { id: string; status: Status; detail: string; required: string }

const root = path.resolve(import.meta.dirname, "..")
const remote = Bun.spawnSync({ cmd: ["git", "remote", "get-url", "origin"], cwd: root, stdout: "pipe" }).stdout.toString().trim()
const has = (name: string) => Boolean(process.env[name])
const file = (name: string) => {
  const value = process.env[name]
  return value ? fs.existsSync(path.resolve(value)) : false
}
const command = (name: string) => Bun.which(name) !== null
const hostedCiPath = path.join(root, "reports/hosted-ci.json")
let hostedCi: { conclusion?: string; runId?: number; headSha?: string; url?: string } | undefined
try { hostedCi = JSON.parse(fs.readFileSync(hostedCiPath, "utf8")) } catch {}
const hostedCiReady = hostedCi?.conclusion === "success"
const checks: Check[] = []

checks.push({
  id: "hosted-ci-run",
  status: hostedCiReady ? "ready" : "blocked",
  detail: hostedCiReady ? `GitHub Actions run ${hostedCi!.runId}: success at ${hostedCi!.headSha}` : "no retained successful hosted CI run",
  required: "hosted CI run and retained logs for the exact commit",
})
checks.push({
  id: "hosted-ci-token",
  status: hostedCiReady ? "ready" : has("GH_TOKEN") || has("GITHUB_TOKEN") ? "partial" : "blocked",
  detail: hostedCiReady ? "authenticated API access used to retain the run result" : has("GH_TOKEN") || has("GITHUB_TOKEN") ? "token present; logs/run still require an authenticated runner check" : "GH_TOKEN/GITHUB_TOKEN absent",
  required: "hosted CI run and retained logs for the exact commit",
})
checks.push({
  id: "hosted-ci-cli",
  status: hostedCiReady || command("gh") ? "ready" : "blocked",
  detail: hostedCiReady ? "GitHub API access used instead of gh CLI" : command("gh") ? "gh installed; authentication not implied" : "GitHub CLI not installed; no credentials configured",
  required: "gh or API access to the hosted workflow",
})
checks.push({
  id: "repository-remote",
  status: remote ? "ready" : "blocked",
  detail: remote || "no git remote",
  required: "public origin for reproducible CI",
})
checks.push({
  id: "physical-android",
  status: command("adb") ? "partial" : "blocked",
  detail: command("adb") ? "adb present; device/cellular not probed" : "adb not installed; no physical device/cellular evidence",
  required: "physical Android device + cellular SIM validation",
})
checks.push({
  id: "human-voice-corpus",
  status: file("OCX_HUMAN_CORPUS") ? "partial" : "blocked",
  detail: file("OCX_HUMAN_CORPUS") ? "corpus path exists; independent scoring not implied" : "OCX_HUMAN_CORPUS not configured with a human corpus",
  required: "English/French/Algerian-Arabic/code-switch corpus with consent and independent scoring",
})
checks.push({
  id: "independent-security-review",
  status: file("OCX_SECURITY_REVIEW") ? "partial" : "blocked",
  detail: file("OCX_SECURITY_REVIEW") ? "security review artifact present; signer independence not verified" : "OCX_SECURITY_REVIEW absent",
  required: "independent security review/report",
})
checks.push({
  id: "independent-accessibility-review",
  status: file("OCX_ACCESSIBILITY_REVIEW") ? "partial" : "blocked",
  detail: file("OCX_ACCESSIBILITY_REVIEW") ? "accessibility review artifact present; reviewer independence not verified" : "OCX_ACCESSIBILITY_REVIEW absent",
  required: "independent accessibility review",
})
checks.push({
  id: "independent-license-review",
  status: "blocked",
  detail: "four bundled license unknowns; no independent legal review",
  required: "independent license review of bundled components",
})
checks.push({
  id: "signing-key-ownership",
  status: has("OCX_PUBLIC_KEY_OWNER") && has("OCX_KEY_REVOCATION_URL") ? "partial" : "blocked",
  detail: has("OCX_PUBLIC_KEY_OWNER") ? "owner set; rotation/revocation still requires external verification" : "no public key owner/revocation policy",
  required: "public signing-key owner, rotation and revocation process",
})
checks.push({
  id: "external-agent",
  status: has("OCX_EXTERNAL_AGENT_URL") && (has("OCX_EXTERNAL_AGENT_TOKEN") || has("OCX_EXTERNAL_AGENT_KEY")) ? "partial" : "blocked",
  detail: has("OCX_EXTERNAL_AGENT_URL") ? "endpoint set; live vendor lifecycle not run" : "OCX_EXTERNAL_AGENT_URL and credentials are not configured",
  required: "real production vendor endpoint/credentials and end-to-end lifecycle",
})

const result = {
  format: "ocx-external-validation",
  version: 1,
  generatedAt: new Date().toISOString(),
  sourceCommit: Bun.spawnSync({ cmd: ["git", "rev-parse", "HEAD"], cwd: root, stdout: "pipe" }).stdout.toString().trim(),
  status: checks.every((check) => check.status === "ready") ? "ready" : "blocked",
  checks,
  limitations: [
    "This probes inputs only; it does not validate human judgments, physical hardware, or independent identity.",
    "No secret values are printed.",
    "A blocked result prevents promotion to production readiness.",
  ],
}
fs.mkdirSync(path.join(root, "reports"), { recursive: true })
fs.writeFileSync(path.join(root, "reports/external-validation.json"), JSON.stringify(result, null, 2) + "\n")
console.log(JSON.stringify({ status: result.status, checks }, null, 2))
if (process.argv.includes("--require") && result.status !== "ready") process.exit(1)
