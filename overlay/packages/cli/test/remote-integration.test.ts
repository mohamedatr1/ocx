import { afterAll, describe, expect, test } from "bun:test"
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { resolvePaths } from "@opencode/ocx/paths"
import { verifyServerValue } from "../src/remote/auth"
import { createCompanion } from "../src/remote/server"
import { adminRequest } from "../src/remote/service"
import { defaultConfig, serverIdentity } from "../src/remote/store"
import { Upstream } from "../src/remote/upstream"

const enabled = process.env.OCX_REMOTE_INTEGRATION === "1"
const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-remote-integration-"))
const paths = resolvePaths({ ...process.env, OCX_HOME: root }, root)
const registrationDir = path.join(os.homedir(), ".local", "state", "opencode")
const registrationFile = ["service.json", "service-local.json"]
  .map((name) => path.join(registrationDir, name))
  .find((file) => fs.existsSync(file))
const upstreamEndpoint = registrationFile
  ? (JSON.parse(fs.readFileSync(registrationFile, "utf8")) as { url: string; password: string; version?: string })
  : undefined
const upstream = upstreamEndpoint ? new Upstream(upstreamEndpoint) : undefined
let companion: ReturnType<typeof createCompanion> | undefined

afterAll(() => {
  companion?.stop()
  fs.rmSync(root, { recursive: true, force: true })
})

function sign(privateKey: crypto.KeyObject, canonical: string) {
  return crypto.sign("sha256", Buffer.from(canonical), privateKey).toString("base64")
}

describe("OCX Remote live integration", () => {
  test.skipIf(!enabled)("pairs, authorizes, filters paths and revokes against the real pinned server", async () => {
    expect(upstream).toBeDefined()
    const config = defaultConfig()
    config.mode = "private"
    config.host = "127.0.0.1"
    config.port = 0
    companion = createCompanion({
      paths,
      config,
      upstream: upstream!,
      host: "127.0.0.1",
      port: 0,
      publicUrl: "http://127.0.0.1",
    })
    companion.state.publicUrl = `http://127.0.0.1:${companion.server.port}`
    const publicUrl = companion.state.publicUrl
    await adminRequest(companion.runtime, "/v1/admin/pair", { method: "POST" })
    const offer = await adminRequest<{ code: string; displayCode: string }>(companion.runtime, "/v1/admin/pair", {
      method: "POST",
    })
    expect(offer.code).toHaveLength(12)

    const deviceKeys = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" })
    const devicePublicKey = deviceKeys.publicKey.export({ format: "der", type: "spki" }).toString("base64")
    const pairResponse = await fetch(`${publicUrl}/v1/pair`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code: offer.displayCode,
        device: { name: "Integration Android", platform: "Android test", publicKey: devicePublicKey, appVersion: "test" },
      }),
    })
    expect(pairResponse.status).toBe(200)
    const pairing = (await pairResponse.json()) as {
      pairingId: string
      pollToken: string
      serverProof: string
      serverProofTimestamp: number
      server: { fingerprint: string }
    }
    const pending = await adminRequest<{ pending: Array<{ id: string }> }>(companion.runtime, "/v1/admin/pending")
    expect(pending.pending).toHaveLength(1)
    const approved = await adminRequest<{ device: { id: string; scopes: string[] } }>(
      companion.runtime,
      `/v1/admin/pair/${pending.pending[0]!.id}/approve`,
      { method: "POST" },
    )
    expect(approved.device.scopes).not.toContain("terminal")
    const status = (await (
      await fetch(`${publicUrl}/v1/pair/${pairing.pairingId}?token=${encodeURIComponent(pairing.pollToken)}`)
    ).json()) as { status: string; device: { id: string } }
    expect(status.status).toBe("approved")

    const proof = `OCX-PAIR1\n${offer.code}\n${approved.device.id}\n${devicePublicKey}\n${pairing.serverProofTimestamp}`
    const identity = serverIdentity(paths)
    expect(verifyServerValue(identity.publicKey, proof, pairing.serverProof)).toBe(true)

    async function signed(method: string, pathWithQuery: string, nonce = crypto.randomUUID()) {
      const body = new Uint8Array()
      const timestamp = String(Date.now())
      const canonical = `OCX1\n${method}\n${pathWithQuery}\n${timestamp}\n${nonce}\n${crypto
        .createHash("sha256")
        .update(body)
        .digest("hex")}`
      return fetch(publicUrl + pathWithQuery, {
        method,
        headers: {
          "x-ocx-device": approved.device.id,
          "x-ocx-timestamp": timestamp,
          "x-ocx-nonce": nonce,
          "x-ocx-signature": sign(deviceKeys.privateKey, canonical),
        },
      })
    }

    const projectsResponse = await signed("GET", "/v1/projects")
    expect(projectsResponse.status).toBe(200)
    const projects = (await projectsResponse.json()) as { projects: Array<{ id: string }> }
    expect(projects.projects.length).toBeGreaterThan(0)
    const projectId = projects.projects[0]!.id
    const sessionResponse = await signed("GET", `/v1/projects/${projectId}/sessions?limit=2`)
    expect(sessionResponse.status).toBe(200)
    const sessionList = (await sessionResponse.json()) as { sessions?: Array<{ id: string }> }
    if (sessionList.sessions?.[0]) {
      const forms = await signed("GET", `/v1/projects/${projectId}/sessions/${sessionList.sessions[0].id}/forms`)
      expect(forms.status).toBe(200)
      expect(Array.isArray(((await forms.json()) as { forms?: unknown[] }).forms)).toBe(true)
    }
    const commands = await signed("GET", `/v1/projects/${projectId}/commands`)
    expect(commands.status).toBe(200)
    expect(Array.isArray(((await commands.json()) as { commands?: unknown[] }).commands)).toBe(true)
    expect((await signed("GET", `/v1/projects/${projectId}/file?path=..%2F..%2Fetc%2Fpasswd`)).status).toBe(400)
    expect((await fetch(`${publicUrl}/v1/projects`)).status).toBe(401)

    const nonce = crypto.randomUUID()
    expect((await signed("GET", "/v1/projects", nonce)).status).toBe(200)
    expect((await signed("GET", "/v1/projects", nonce)).status).toBe(401)

    const stream = await signed("GET", `/v1/projects/${projectId}/events`)
    expect(stream.status).toBe(200)
    const reader = stream.body!.getReader()
    const hello = await Promise.race([
      reader.read().then((chunk) => new TextDecoder().decode(chunk.value)),
      Bun.sleep(3000).then(() => "timeout"),
    ])
    expect(hello).toContain("event: hello")
    await adminRequest(companion.runtime, `/v1/admin/devices/${approved.device.id}/revoke`, { method: "POST" })
    const closed = await Promise.race([
      reader.read().then((chunk) => chunk.done).catch(() => true),
      Bun.sleep(3000).then(() => false),
    ])
    expect(closed).toBe(true)
    expect((await signed("GET", "/v1/projects")).status).toBe(401)
  })
})
