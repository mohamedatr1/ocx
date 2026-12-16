package dev.ocx.remote.data

import java.security.KeyFactory
import java.security.MessageDigest
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.util.Base64

/**
 * Pairing identity checks. The QR fingerprint is the SHA-256 of the server SPKI
 * key, so it must be recomputed from the key used to verify the proof. Accepting
 * the fingerprint string and an independent key from the same unauthenticated
 * response would let a malicious endpoint substitute its own key.
 */
object PairingProof {
    fun fingerprint(serverPublicKeyBase64: String): String {
        val der = Base64.getDecoder().decode(serverPublicKeyBase64)
        val digest = MessageDigest.getInstance("SHA-256").digest(der)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(digest)
    }

    fun verify(
        code: String,
        deviceId: String,
        devicePublicKey: String,
        serverPublicKey: String,
        expectedFingerprint: String,
        responseFingerprint: String? = null,
        serverProof: String,
        timestamp: Long,
    ): Boolean {
        val computed = runCatching { fingerprint(serverPublicKey) }.getOrNull() ?: return false
        // An empty expected fingerprint is the documented manual-entry
        // fallback: pin the self-consistent response fingerprint instead.
        if (expectedFingerprint.isNotBlank() && !constantTimeEquals(computed, expectedFingerprint)) return false
        if (!responseFingerprint.isNullOrBlank() && !constantTimeEquals(computed, responseFingerprint)) return false
        val der = runCatching { Base64.getDecoder().decode(serverPublicKey) }.getOrNull() ?: return false
        val key = runCatching {
            KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(der))
        }.getOrNull() ?: return false
        val canonical = "OCX-PAIR1\n$code\n$deviceId\n$devicePublicKey\n$timestamp"
        return runCatching {
            val verifier = Signature.getInstance("SHA256withECDSA")
            verifier.initVerify(key)
            verifier.update(canonical.toByteArray(Charsets.UTF_8))
            verifier.verify(Base64.getDecoder().decode(serverProof))
        }.getOrDefault(false)
    }

    private fun constantTimeEquals(a: String, b: String): Boolean =
        MessageDigest.isEqual(a.toByteArray(Charsets.UTF_8), b.toByteArray(Charsets.UTF_8))
}
