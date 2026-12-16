package dev.ocx.remote.data

import android.content.Context
import android.content.SharedPreferences
import android.util.Base64
import kotlinx.serialization.encodeToString
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class ThemePreference(val dark: Boolean = true)
data class NotificationPreferences(
    val approvals: Boolean = true,
    val completed: Boolean = true,
    val failures: Boolean = true,
    val connection: Boolean = true,
)

class SecureStore(context: Context) {
    private val prefs: SharedPreferences = runCatching {
        val key = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "ocx_remote_secure",
            key,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }.getOrElse {
        // Connection metadata is not a secret key, but it is still isolated from cloud backup.
        // If the platform Keystore is unavailable, the app must not silently write credentials;
        // only the non-secret connection list is stored here and the user is asked to repair it.
        context.getSharedPreferences("ocx_remote_metadata", Context.MODE_PRIVATE)
    }

    private val connections = MutableStateFlow(loadConnections())
    val connectionList: StateFlow<List<SavedConnection>> = connections.asStateFlow()

    private val active = MutableStateFlow(prefs.getString("active_connection", null))
    val activeId: StateFlow<String?> = active.asStateFlow()

    private val voiceLanguage = MutableStateFlow(prefs.getString("voice_language", "") ?: "")
    val voiceLanguageCode: StateFlow<String> = voiceLanguage.asStateFlow()

    private val notifyPrefs = MutableStateFlow(
        NotificationPreferences(
            approvals = prefs.getBoolean("notify_approvals", true),
            completed = prefs.getBoolean("notify_completed", true),
            failures = prefs.getBoolean("notify_failures", true),
            connection = prefs.getBoolean("notify_connection", true),
        ),
    )
    val notifications: StateFlow<NotificationPreferences> = notifyPrefs.asStateFlow()

    fun loadConnections(): List<SavedConnection> {
        val raw = prefs.getString("connections", null) ?: return emptyList()
        return runCatching { OcxJson.decodeFromString<List<SavedConnection>>(raw) }.getOrDefault(emptyList())
    }

    fun saveConnection(connection: SavedConnection) {
        val next = loadConnections().filterNot { it.id == connection.id } + connection
        prefs.edit().putString("connections", OcxJson.encodeToString(next)).apply()
        connections.value = next
        setActive(connection.id)
    }

    fun removeConnection(id: String) {
        val next = loadConnections().filterNot { it.id == id }
        prefs.edit().putString("connections", OcxJson.encodeToString(next)).apply()
        connections.value = next
        if (active.value == id) setActive(next.firstOrNull()?.id)
    }

    fun setActive(id: String?) {
        prefs.edit().putString("active_connection", id).apply()
        active.value = id
    }

    fun setVoiceLanguage(code: String) {
        prefs.edit().putString("voice_language", code).apply()
        voiceLanguage.value = code
    }

    fun setNotifications(preferences: NotificationPreferences) {
        prefs.edit()
            .putBoolean("notify_approvals", preferences.approvals)
            .putBoolean("notify_completed", preferences.completed)
            .putBoolean("notify_failures", preferences.failures)
            .putBoolean("notify_connection", preferences.connection)
            .apply()
        notifyPrefs.value = preferences
    }

    private fun draftKey(sessionId: String, connectionId: String?): String =
        if (connectionId.isNullOrBlank()) "draft_$sessionId" else "draft_${connectionId}_$sessionId"

    fun saveDraft(sessionId: String, text: String, connectionId: String? = active.value) {
        // Prompt drafts are user content; never persist them to the plaintext
        // fallback store when the platform Keystore/EncryptedSharedPreferences
        // is unavailable. Settings surfaces hasEncryptionWarning().
        if (hasEncryptionWarning()) return
        prefs.edit().putString(draftKey(sessionId, connectionId), text).apply()
    }

    fun draft(sessionId: String, connectionId: String? = active.value): String =
        if (hasEncryptionWarning()) "" else prefs.getString(draftKey(sessionId, connectionId), "").orEmpty()

    fun clearDraft(sessionId: String, connectionId: String? = active.value) {
        prefs.edit().remove(draftKey(sessionId, connectionId)).apply()
    }

    fun clearDraftsForConnection(connectionId: String) {
        val prefix = "draft_${connectionId}_"
        val keys = prefs.all.keys.filter { it.startsWith(prefix) }
        if (keys.isEmpty()) return
        prefs.edit().apply { keys.forEach { remove(it) } }.apply()
    }

    fun hasEncryptionWarning(): Boolean = prefs !is EncryptedSharedPreferences
}

interface DeviceSigner {
    val alias: String
    val publicKeyBase64: String
    fun sign(data: ByteArray): ByteArray
}

class AndroidDeviceKeyStore {
    fun aliasFor(connectionId: String) = "ocx_remote_key_$connectionId"

    fun create(connectionId: String): DeviceSigner {
        val alias = aliasFor(connectionId)
        val keyStore = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (keyStore.containsAlias(alias)) keyStore.deleteEntry(alias)
        val generator = java.security.KeyPairGenerator.getInstance("EC", "AndroidKeyStore")
        generator.initialize(
            android.security.keystore.KeyGenParameterSpec.Builder(
                alias,
                android.security.keystore.KeyProperties.PURPOSE_SIGN or android.security.keystore.KeyProperties.PURPOSE_VERIFY,
            )
                .setAlgorithmParameterSpec(java.security.spec.ECGenParameterSpec("secp256r1"))
                .setDigests(android.security.keystore.KeyProperties.DIGEST_SHA256)
                .setUserAuthenticationRequired(false)
                .build(),
        )
        val pair = generator.generateKeyPair()
        return object : DeviceSigner {
            override val alias: String = alias
            override val publicKeyBase64: String = Base64.encodeToString(pair.public.encoded, Base64.NO_WRAP)
            override fun sign(data: ByteArray): ByteArray {
                val signature = java.security.Signature.getInstance("SHA256withECDSA")
                signature.initSign(pair.private)
                signature.update(data)
                return signature.sign()
            }
        }
    }

    fun load(connectionId: String): DeviceSigner? {
        val alias = aliasFor(connectionId)
        val keyStore = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val privateKey = keyStore.getKey(alias, null) as? java.security.PrivateKey ?: return null
        val certificate = keyStore.getCertificate(alias) ?: return null
        return object : DeviceSigner {
            override val alias: String = alias
            override val publicKeyBase64: String = Base64.encodeToString(certificate.publicKey.encoded, Base64.NO_WRAP)
            override fun sign(data: ByteArray): ByteArray {
                val signature = java.security.Signature.getInstance("SHA256withECDSA")
                signature.initSign(privateKey)
                signature.update(data)
                return signature.sign()
            }
        }
    }

    fun delete(connectionId: String) {
        runCatching {
            val keyStore = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            keyStore.deleteEntry(aliasFor(connectionId))
        }
    }
}
