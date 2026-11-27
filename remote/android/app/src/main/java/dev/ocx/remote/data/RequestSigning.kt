package dev.ocx.remote.data

import java.security.MessageDigest

object RequestSigning {
    fun canonical(method: String, pathWithQuery: String, body: ByteArray, timestamp: String, nonce: String): String =
        "OCX1\n${method.uppercase()}\n$pathWithQuery\n$timestamp\n$nonce\n${sha256Hex(body)}"

    fun sha256Hex(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}
