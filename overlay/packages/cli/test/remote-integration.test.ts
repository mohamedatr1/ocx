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
    config.policy.filesystem = "host"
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
    expect(approved.device.scopes).not.toContain("approvals")
    const status = (await (
      await fetch(`${publicUrl}/v1/pair/${pairing.pairingId}?token=${encodeURIComponent(pairing.pollToken)}`)
    ).json()) as { status: string; device: { id: string } }
    expect(status.status).toBe("approved")

    const proof = `OCX-PAIR1\n${offer.code}\n${approved.device.id}\n${devicePublicKey}\n${pairing.serverProofTimestamp}`
    const identity = serverIdentity(paths)
    expect(verifyServerValue(identity.publicKey, proof, pairing.serverProof)).toBe(true)

    function signedRequest(method: string, pathWithQuery: string, body: Uint8Array, nonce: string) {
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
          ...(body.length ? { "content-type": "application/json" } : {}),
        },
        ...(body.length ? { body: body as unknown as BodyInit } : {}),
      })
    }

    async function signed(method: string, pathWithQuery: string, nonce = crypto.randomUUID()) {
      return signedRequest(method, pathWithQuery, new Uint8Array(), nonce)
    }

    async function signedJson(method: string, pathWithQuery: string, payload: unknown) {
      return signedRequest(method, pathWithQuery, new TextEncoder().encode(JSON.stringify(payload)), crypto.randomUUID())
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
      expect(forms.status).toBe(403)
    }
    const commands = await signed("GET", `/v1/projects/${projectId}/commands`)
    expect(commands.status).toBe(200)
    expect(Array.isArray(((await commands.json()) as { commands?: unknown[] }).commands)).toBe(true)
    const agents = await signed("GET", `/v1/projects/${projectId}/agents`)
    expect(agents.status).toBe(200)
    const agentList = ((await agents.json()) as { agents?: unknown[] }).agents ?? []
    expect(agentList.length).toBeGreaterThan(0)
    const models = await signed("GET", `/v1/projects/${projectId}/models`)
    expect(models.status).toBe(200)
    const modelList = ((await models.json()) as { models?: Array<{ id?: string; providerID?: string; status?: string }> }).models ?? []
    expect(modelList.length).toBeGreaterThan(0)

    const hostRoots = await signed("GET", `/v1/projects/${projectId}/host/roots`)
    expect(hostRoots.status).toBe(200)
    expect(Array.isArray(((await hostRoots.json()) as { roots?: unknown[] }).roots)).toBe(true)
    const hostTemp = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-host-files-"))
    try {
      const folderName = "created-by-integration"
      const createFolder = await signedJson("POST", `/v1/projects/${projectId}/host/folder`, { parent: hostTemp, name: folderName })
      expect(createFolder.status).toBe(201)
      const listHost = await signed("GET", `/v1/projects/${projectId}/host/files?path=${encodeURIComponent(hostTemp)}`)
      expect(listHost.status).toBe(200)
      const hostEntries = ((await listHost.json()) as { entries?: Array<{ name?: string; type?: string }> }).entries ?? []
      expect(hostEntries.some((entry) => entry.name === folderName && entry.type === "directory")).toBe(true)
    } finally {
      fs.rmSync(hostTemp, { recursive: true, force: true })
    }

    const project = (projects as { projects: Array<{ id: string; canonical?: string }> }).projects.find((item) => item.id === projectId)!
    const projectCanonical = project.canonical ?? ""
    const created = await signedJson("POST", `/v1/projects/${projectId}/sessions`, { title: "Remote integration controls" })
    expect(created.status).toBe(201)
    const createdSession = ((await created.json()) as { session: { id: string } }).session
    try {
      expect((await signedJson("POST", `/v1/projects/${projectId}/sessions/${createdSession.id}/agent`, { agent: "plan" })).status).toBe(200)
      const chosenModel = modelList.find((item) => item.status === "active") ?? modelList[0]!
      expect(
        (await signedJson("POST", `/v1/projects/${projectId}/sessions/${createdSession.id}/model`, {
          model: { providerID: chosenModel.providerID, id: chosenModel.id },
        })).status,
      ).toBe(200)
      const switched = await signed("GET", `/v1/projects/${projectId}/sessions/${createdSession.id}`)
      expect(switched.status).toBe(200)
      const switchedSession = ((await switched.json()) as { session: { agent?: string; model?: { id?: string; providerID?: string } } }).session
      expect(switchedSession.agent).toBe("plan")
      expect(switchedSession.model?.id).toBe(chosenModel.id)

      const disabledCommand = await signedJson("POST", `/v1/projects/${projectId}/sessions/${createdSession.id}/command`, {
        name: "preset",
        text: "opencode-go",
      })
      expect(disabledCommand.status).toBe(403)
      expect(((await disabledCommand.json()) as { error?: { code?: string } }).error?.code).toBe("remote_commands_disabled")
      const interrupt = await signedJson("POST", `/v1/projects/${projectId}/sessions/${createdSession.id}/interrupt`, {})
      expect(interrupt.status).toBe(200)
    } finally {
      if (projectCanonical) {
        await upstream!.json(`/api/session/${createdSession.id}`, {
          method: "DELETE",
          query: { "location[directory]": projectCanonical },
        }).catch(() => undefined)
      }
    }
    expect((await signed("GET", `/v1/projects/${projectId}/file?path=..%2F..%2Fetc%2Fpasswd`)).status).toBe(400)
    expect((await fetch(`${publicUrl}/v1/projects`)).status).toBe(401)

    // Each route checks its own capability; a project-readable device is not
    // implicitly allowed to read files, drive chat, or switch models.
    const eventDevice = companion!.state.devices.find((item) => item.id === approved.device.id)!
    const eventScopes = [...eventDevice.scopes]
    eventDevice.scopes = eventScopes.filter((scope) => scope !== "sessions")
    expect((await signed("GET", `/v1/projects/${projectId}/events`)).status).toBe(403)
    eventDevice.scopes = eventScopes.filter((scope) => scope !== "files")
    expect((await signed("GET", `/v1/projects/${projectId}/files?path=.`)).status).toBe(403)
    eventDevice.scopes = eventScopes.filter((scope) => scope !== "chat")
    expect((await signedJson("POST", `/v1/projects/${projectId}/sessions/none/interrupt`, {})).status).toBe(403)
    eventDevice.scopes = eventScopes.filter((scope) => scope !== "models")
    expect(
      (await signedJson("POST", `/v1/projects/${projectId}/sessions/none/model`, { model: { providerID: "p", id: "m" } })).status,
    ).toBe(403)
    eventDevice.scopes = eventScopes
    expect((await signed("GET", `/v1/projects/${projectId}/unmapped`)).status).toBe(404)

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
    // Closing the phone's event stream is a detach, not a host shutdown.
    const detached = await signed("GET", `/v1/projects/${projectId}/events`)
    const detachedReader = detached.body!.getReader()
    await detachedReader.read()
    await detachedReader.cancel()
    await Bun.sleep(250)
    expect((await signed("GET", "/v1/projects")).status).toBe(200)
    await adminRequest(companion.runtime, `/v1/admin/devices/${approved.device.id}/revoke`, { method: "POST" })
    const closed = await Promise.race([
      reader.read().then((chunk) => chunk.done).catch(() => true),
      Bun.sleep(3000).then(() => false),
    ])
    expect(closed).toBe(true)
    expect((await signed("GET", "/v1/projects")).status).toBe(401)
  })
})
