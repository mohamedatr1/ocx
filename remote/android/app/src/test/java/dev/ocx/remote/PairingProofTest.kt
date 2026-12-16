package dev.ocx.remote.data

import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.util.Base64
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PairingProofTest {
    private fun keyPair(): KeyPair =
        KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()

    private fun spki(key: KeyPair): String =
        Base64.getEncoder().encodeToString(key.public.encoded)

    private fun proof(key: KeyPair, code: String, deviceId: String, deviceKey: String, timestamp: Long): String {
        val canonical = "OCX-PAIR1\n$code\n$deviceId\n$deviceKey\n$timestamp"
        return Base64.getEncoder().encodeToString(
            Signature.getInstance("SHA256withECDSA").run {
                initSign(key.private)
                update(canonical.toByteArray(Charsets.UTF_8))
                sign()
            },
        )
    }

    @Test
    fun acceptsProofWhenKeyMatchesQrFingerprint() {
        val server = keyPair()
        val device = keyPair()
        val deviceKey = spki(device)
        val code = "ABCDEFGHJKLM"
        val deviceId = "dev_test"
        val timestamp = 1_700_000_000_000L
        val serverKey = spki(server)
        val fingerprint = PairingProof.fingerprint(serverKey)
        assertTrue(
            PairingProof.verify(
                code = code,
                deviceId = deviceId,
                devicePublicKey = deviceKey,
                serverPublicKey = serverKey,
                expectedFingerprint = fingerprint,
                responseFingerprint = fingerprint,
                serverProof = proof(server, code, deviceId, deviceKey, timestamp),
                timestamp = timestamp,
            ),
        )
    }

    @Test
    fun rejectsSubstitutedServerKeyEvenWithValidAttackerProof() {
        val pinnedServer = keyPair()
        val attacker = keyPair()
        val device = keyPair()
        val deviceKey = spki(device)
        val code = "ABCDEFGHJKLM"
        val deviceId = "dev_test"
        val timestamp = 1_700_000_000_000L
        val attackerKey = spki(attacker)
        val pinnedFingerprint = PairingProof.fingerprint(spki(pinnedServer))
        assertFalse(
            PairingProof.verify(
                code = code,
                deviceId = deviceId,
                devicePublicKey = deviceKey,
                serverPublicKey = attackerKey,
                expectedFingerprint = pinnedFingerprint,
                responseFingerprint = pinnedFingerprint,
                serverProof = proof(attacker, code, deviceId, deviceKey, timestamp),
                timestamp = timestamp,
            ),
        )
    }

    @Test
    fun acceptsSelfConsistentProofForManualEntryWithoutPinnedFingerprint() {
        val server = keyPair()
        val device = keyPair()
        val deviceKey = spki(device)
        val code = "ABCDEFGHJKLM"
        val deviceId = "dev_test"
        val timestamp = 1_700_000_000_000L
        val serverKey = spki(server)
        val fingerprint = PairingProof.fingerprint(serverKey)
        assertTrue(
            PairingProof.verify(
                code = code,
                deviceId = deviceId,
                devicePublicKey = deviceKey,
                serverPublicKey = serverKey,
                expectedFingerprint = "",
                responseFingerprint = fingerprint,
                serverProof = proof(server, code, deviceId, deviceKey, timestamp),
                timestamp = timestamp,
            ),
        )
    }

    @Test
    fun rejectsInconsistentResponseFingerprintWhenUnpinned() {
        val server = keyPair()
        val device = keyPair()
        val deviceKey = spki(device)
        val code = "ABCDEFGHJKLM"
        val deviceId = "dev_test"
        val timestamp = 1_700_000_000_000L
        assertFalse(
            PairingProof.verify(
                code = code,
                deviceId = deviceId,
                devicePublicKey = deviceKey,
                serverPublicKey = spki(server),
                expectedFingerprint = "",
                responseFingerprint = "different",
                serverProof = proof(server, code, deviceId, deviceKey, timestamp),
                timestamp = timestamp,
            ),
        )
    }
}
