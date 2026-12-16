package dev.ocx.remote

import dev.ocx.remote.data.PairingApi
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

class PairingApiTest {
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
    fun healthReportsHostIdentityAndLatency() = runBlocking {
        val server = ServerSocket(0)
        val worker = thread(isDaemon = true) {
            try {
                val socket: Socket = server.accept()
                socket.use {
                    readHead(it.getInputStream())
                    val payload = """{"name":"STUDIO-MAC","protocol":1,"version":"1.0.0-rc.1","serverFingerprint":"fp","upstream":"2.4.3","pairing":true}"""
                    val response = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${payload.length}\r\nConnection: close\r\n\r\n$payload"
                    it.getOutputStream().use { out -> out.write(response.toByteArray()); out.flush() }
                }
            } catch (_: Throwable) {
            }
        }
        try {
            val probe = PairingApi().health("http://127.0.0.1:${server.localPort}/")
            assertEquals("STUDIO-MAC", probe.health.name)
            assertEquals("2.4.3", probe.health.upstream)
            assertTrue(probe.health.pairing)
            assertTrue(probe.latencyMs >= 0)
            worker.join(5_000)
        } finally {
            server.close()
        }
    }
}
