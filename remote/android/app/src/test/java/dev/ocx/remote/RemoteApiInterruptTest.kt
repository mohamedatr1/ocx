package dev.ocx.remote

import dev.ocx.remote.data.DeviceSigner
import dev.ocx.remote.data.RemoteApi
import dev.ocx.remote.data.SavedConnection
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

class RemoteApiInterruptTest {
    private fun readHead(input: java.io.InputStream): String {
        val buffer = StringBuilder()
        while (!buffer.endsWith("\r\n\r\n")) {
            val next = input.read()
            if (next < 0) break
            buffer.append(next.toChar())
        }
        return buffer.toString()
    }

    @Test
    fun interruptSendsPostWithJsonBodyAndParsesResult() = runBlocking {
        val server = ServerSocket(0)
        val method = AtomicReference<String>()
        val body = AtomicReference<String>()
        val worker = thread(isDaemon = true) {
            try {
                val socket: Socket = server.accept()
                socket.use {
                    val input = it.getInputStream()
                    val head = readHead(input)
                    method.set(head.lineSequence().firstOrNull()?.substringBefore(" ") ?: "")
                    val length = head.lineSequence()
                        .firstOrNull { line -> line.startsWith("Content-Length:", true) }
                        ?.substringAfter(":")?.trim()?.toIntOrNull() ?: 0
                    body.set(String(input.readNBytes(length), Charsets.UTF_8))
                    val payload = """{"interrupted":true}"""
                    val response = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${payload.length}\r\nConnection: close\r\n\r\n$payload"
                    it.getOutputStream().use { out -> out.write(response.toByteArray()); out.flush() }
                }
            } catch (_: Throwable) {
            }
        }
        try {
            val connection = SavedConnection(
                id = "test",
                displayName = "Test",
                baseUrl = "http://127.0.0.1:${server.localPort}",
                fingerprint = "test",
                serverPublicKey = "",
                deviceId = "dev_test",
                deviceName = "Test",
                platform = "JVM",
                scopes = listOf("chat"),
                createdAt = "0",
            )
            val signer = object : DeviceSigner {
                override val alias = "test"
                override val publicKeyBase64 = ""
                override fun sign(data: ByteArray): ByteArray = ByteArray(64)
            }
            val api = RemoteApi(connection, signer)
            assertTrue(api.interrupt("p", "s"))
            worker.join(5_000)
            assertEquals("POST", method.get())
            assertEquals("{}", body.get())
        } finally {
            server.close()
        }
    }
}
