package dev.ocx.remote

import dev.ocx.remote.data.PairingPayload
import dev.ocx.remote.data.RemoteApi
import dev.ocx.remote.data.RemoteApiException
import dev.ocx.remote.data.RequestSigning
import dev.ocx.remote.data.parseChatMessages
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ProtocolTest {
    @Test
    fun parsesAndValidatesPairingQr() {
        val payload = PairingPayload.parse(
            "ocx://pair?v=1&u=https%3A%2F%2Fhost.tailnet.ts.net&c=ABCDEFGHJKLM&f=fingerprint&s=public",
        )
        assertEquals("https://host.tailnet.ts.net", payload.serverUrl)
        assertEquals("ABCDEFGHJKLM", payload.code)
        assertEquals("fingerprint", payload.fingerprint)
        assertEquals("public", payload.serverPublicKey)
    }

    @Test
    fun rejectsMaliciousPairingQr() {
        val invalid = listOf(
            "https://example.com",
            "ocx://notpair?v=1&u=https%3A%2F%2Fhost&c=ABCDEFGHJKLM&f=f",
            "ocx://pair?v=2&u=https%3A%2F%2Fhost&c=ABCDEFGHJKLM&f=f",
            "ocx://pair?v=1&u=http%3A%2F%2Fevil.example&c=ABCDEFGHJKLM&f=f",
            "ocx://pair?v=1&u=https%3A%2F%2Fhost&f=f",
        )
        for (qr in invalid) {
            var failed = false
            try { PairingPayload.parse(qr) } catch (_: Exception) { failed = true }
            assertTrue("should reject $qr", failed)
        }
    }

    @Test
    fun urlPolicyAcceptsHttpsPrivateLanAndTailscale() {
        assertEquals("host.ts.net", RemoteApi.validateBaseUrl("https://host.ts.net").host)
        assertEquals("100.100.20.30", RemoteApi.validateBaseUrl("http://100.100.20.30:47831").host)
        assertEquals("192.168.1.10", RemoteApi.validateBaseUrl("http://192.168.1.10:47831").host)
        assertEquals("10.0.0.5", RemoteApi.validateBaseUrl("http://10.0.0.5:47831").host)
        assertEquals("172.16.4.2", RemoteApi.validateBaseUrl("http://172.16.4.2:47831").host)
        assertEquals("169.254.10.20", RemoteApi.validateBaseUrl("http://169.254.10.20:47831").host)
        assertEquals("laptop.local", RemoteApi.validateBaseUrl("http://laptop.local:47831").host)
    }

    @Test
    fun urlPolicyRejectsPublicPlainHttpAndCredentials() {
        val rejected = listOf(
            "http://example.com", "http://8.8.8.8", "http://fcbarcelona.example",
            "https://user:pass@host", "ftp://host",
            // Non-numeric labels must never be dropped to form a private IPv4 match.
            "http://10.0.0.1.attacker.example", "http://192.168.1.1.example.com",
            "http://100.64.0.1.example.com", "http://172.16.0.1.evil.test",
        )
        for (value in rejected) {
            var failed = false
            try { RemoteApi.validateBaseUrl(value) } catch (_: RemoteApiException) { failed = true }
            assertTrue("should reject $value", failed)
        }
    }

    @Test
    fun httpClientDoesNotFollowRedirects() {
        val client = RemoteApi.baseClient()
        assertEquals(false, client.followRedirects)
        assertEquals(false, client.followSslRedirects)
    }

    @Test
    fun canonicalRequestMatchesServerContract() {
        val body = "{\"text\":\"hello\"}".toByteArray()
        val canonical = RequestSigning.canonical(
            "POST",
            "/v1/projects/p1/sessions/s1/prompt",
            body,
            "1700000000000",
            "nonce-1234567890",
        )
        val expectedHash = RequestSigning.sha256Hex(body)
        assertEquals(
            "OCX1\nPOST\n/v1/projects/p1/sessions/s1/prompt\n1700000000000\nnonce-1234567890\n$expectedHash",
            canonical,
        )
        assertEquals(64, expectedHash.length)
    }

    @Test
    fun parsesToolMessagesAndSkipsUnknownTypes() {
        val raw = Json.parseToJsonElement(
            """
            [
              {"id":"msg_1","type":"user","time":{"created":1},"text":"Fix it"},
              {"id":"msg_2","type":"assistant","time":{"created":2},"agent":"build","content":[
                {"type":"text","text":"Working"},
                {"type":"tool","id":"tool_1","name":"bash","state":{"status":"completed","input":{"command":"ls"},"content":[{"type":"text","text":"a.txt"}]}}
              ]},
              {"id":"msg_3","type":"unknown-new-type","time":{"created":3}}
            ]
            """.trimIndent(),
        ).jsonArray
        val entries = parseChatMessages(raw)
        assertEquals(2, entries.size)
        val assistant = entries[1] as dev.ocx.remote.data.ChatEntry.Assistant
        assertEquals("Working", assistant.text)
        assertEquals("bash", assistant.tools.single().name)
        assertEquals("a.txt", assistant.tools.single().output)
    }
}
