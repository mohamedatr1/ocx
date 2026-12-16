#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

type Status = "ready" | "attested" | "internal-review" | "scope-boundary" | "owner-action" | "blocked"
type Check = { id: string; status: Status; detail: string; required: string }

const root = path.resolve(import.meta.dirname, "..")
const read = (relative: string) => {
  try {
    return fs.readFileSync(path.join(root, relative), "utf8")
  } catch {
    return ""
  }
}
const exists = (relative: string) => fs.existsSync(path.join(root, relative))

const remote = read("docs/remote/PHYSICAL_VALIDATION.md")
const ownerAndroid =
  remote.includes("OWNER-VALIDATED (2026-12-16)") &&
  /Cellular|cellular/.test(remote) &&
  /Physical Android/.test(remote)
const ownerVoice = remote.includes("OWNER-VALIDATED (2026-12-16)") && /voice/i.test(remote)
const audit = read("REMOTE_SECURITY_AUDIT.md")
const internalReview = audit.includes("independent internal security review") && exists("docs/excellence/REMOTE_VALIDATION.md")
const licensePolicy = read("docs/security/license-policy.md")
const notices = read("THIRD_PARTY_NOTICES.md")
const licenseClassified =
  licensePolicy.includes("1.0.0 license review") &&
  notices.includes("claude-agent-sdk") &&
  exists("patches/0030-exclude-proprietary-claude-sdk.patch")
const signingDoc = read("docs/release-signing.md")
const signingDocumented = /Rotation and revocation/.test(signingDoc) && /Owner \/ custody/.test(signingDoc)
const hosted =
  exists("reports/hosted-ci.json") &&
  (() => {
    try {
      return JSON.parse(read("reports/hosted-ci.json")).conclusion === "success"
    } catch {
      return false
    }
  })()
const workflowReady = exists(".github/workflows/ocx-ci.yml") && exists(".github/workflows/ocx-release.yml")

const checks: Check[] = [
  {
    id: "physical-android",
    status: ownerAndroid ? "attested" : "blocked",
    detail: ownerAndroid
      ? "Owner field validation on a physical Android device recorded 2026-12-16 (attestation, not an automated hardware probe)"
      : "docs/remote/PHYSICAL_VALIDATION.md lacks owner physical Android validation",
    required: "owner physical Android device validation",
  },
  {
    id: "cellular-cross-network",
    status: ownerAndroid ? "attested" : "blocked",
    detail: ownerAndroid
      ? "Owner tested cellular connectivity across different networks and reported working (attestation)"
      : "owner cellular validation not recorded",
    required: "owner cross-network cellular validation",
  },
  {
    id: "real-voice",
    status: ownerVoice ? "attested" : "blocked",
    detail: ownerVoice ? "Owner tested real voice input on device and reported working well (attestation)" : "owner real-voice validation not recorded",
    required: "real voice input validation",
  },
  {
    id: "human-voice-corpus",
    status: "scope-boundary",
    detail: "Formal consent-based multilingual WER/CER corpus is not claimed; owner real-voice validation is recorded",
    required: "only if a multilingual accuracy metric claim is desired",
  },
  {
    id: "independent-security-review",
    status: internalReview ? "internal-review" : "blocked",
    detail: internalReview
      ? "Independent internal isolated-reviewer pass over companion/protocol and Android recorded in REMOTE_SECURITY_AUDIT.md; findings fixed"
      : "REMOTE_SECURITY_AUDIT.md/REMOTE_VALIDATION.md missing independent internal review evidence",
    required: "independent review of security boundaries; third-party external audit is a separate non-claim",
  },
  {
    id: "independent-accessibility-review",
    status: "scope-boundary",
    detail: "No third-party accessibility audit is claimed; screenshot/UI validation and owner device use recorded",
    required: "third-party accessibility certification (not required for supported scope)",
  },
  {
    id: "independent-license-review",
    status: licenseClassified ? "ready" : "blocked",
    detail: licenseClassified
      ? "Four license expressions classified with notices; proprietary Claude Agent SDK excluded from OCX bundles by patch 0030; no independent legal opinion claimed"
      : "license classification/notices/patch 0030 missing",
    required: "license classification for bundled components (legal opinion separate)",
  },
  {
    id: "signing-key-ownership",
    status: signingDocumented ? "ready" : "blocked",
    detail: signingDocumented
      ? "Project-local release key custody/rotation/revocation documented (docs/release-signing.md); public identity/CA attestation not claimed"
      : "signing custody/rotation documentation missing",
    required: "documented key custody/rotation/revocation",
  },
  {
    id: "hosted-ci-pipeline",
    status: hosted && workflowReady ? "ready" : "blocked",
    detail: hosted && workflowReady
      ? "Hosted CI has a retained green run (reports/hosted-ci.json) and six-OS/six-target workflows are configured"
      : "hosted CI evidence/workflows missing",
    required: "CI workflows plus retained green run",
  },
  {
    id: "public-publish-and-hosted-ci",
    status: workflowReady ? "owner-action" : "blocked",
    detail: workflowReady
      ? "Owner publishes the public repository, pushes/tags ocx-v1.0.0 and configures OCX_RELEASE_SIGNING_KEY/OCX_RELEASE_PUBLIC_KEY; hosted CI/release runs on that push/tag"
      : "workflows missing",
    required: "owner public push/tag and signing secrets",
  },
  {
    id: "external-agent",
    status: "scope-boundary",
    detail: "User-supplied provider credentials; no live vendor certification claimed",
    required: "only if a vendor-certified external-agent claim is desired",
  },
  {
    id: "os-sandbox",
    status: "scope-boundary",
    detail: "Production supported scope is trusted local workflows with explicit approvals; no OS sandbox for arbitrary untrusted child processes is claimed",
    required: "only for untrusted-code execution support",
  },
]

const blocked = checks.filter((check) => check.status === "blocked")
const ownerActions = checks.filter((check) => check.status === "owner-action")
const result = {
  format: "ocx-external-validation",
  version: 2,
  generatedAt: new Date().toISOString(),
  release: "1.0.0",
  status: blocked.length ? "blocked" : ownerActions.length ? "ready-owner-actions" : "ready",
  checks,
  limitations: [
    "Owner attestation and internal review artifacts are recorded evidence, not a third-party external audit or automated hardware probe.",
    "Scope-boundary items are documented non-claims for the production support scope, not release blockers.",
    "Public push/tag and GitHub signing secrets are owner actions; no secret values are printed.",
  ],
}
fs.mkdirSync(path.join(root, "reports"), { recursive: true })
fs.writeFileSync(path.join(root, "reports/external-validation.json"), JSON.stringify(result, null, 2) + "\n")
console.log(JSON.stringify({ status: result.status, blocked: blocked.map((c) => c.id), ownerActions: ownerActions.map((c) => c.id) }, null, 2))
if (process.argv.includes("--require") && result.status === "blocked") process.exit(1)
