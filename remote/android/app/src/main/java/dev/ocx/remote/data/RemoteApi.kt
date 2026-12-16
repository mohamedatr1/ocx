package dev.ocx.remote.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.Base64
import java.util.UUID
import java.util.concurrent.TimeUnit

class RemoteApiException(message: String, val status: Int = 0, val code: String = "error") : Exception(message)

data class EventFrame(val type: String?, val data: JsonObject)

class RemoteApi(
    private val connection: SavedConnection,
    private val signer: DeviceSigner,
    private val client: OkHttpClient = baseClient(),
) {
    private val signed: OkHttpClient = client.newBuilder()
        .addInterceptor { chain -> chain.proceed(sign(chain.request())) }
        .build()

    private fun sign(request: Request): Request {
        val body = request.body?.let { body ->
            val buffer = okio.Buffer()
            body.writeTo(buffer)
            buffer.readByteArray()
        } ?: ByteArray(0)
        val timestamp = System.currentTimeMillis().toString()
        val nonce = UUID.randomUUID().toString()
        val query = request.url.encodedQuery?.let { "?$it" } ?: ""
        val canonical = RequestSigning.canonical(request.method, "${request.url.encodedPath}$query", body, timestamp, nonce)
        val signature = signer.sign(canonical.toByteArray(Charsets.UTF_8))
        return request.newBuilder()
            .header("x-ocx-device", connection.deviceId)
            .header("x-ocx-timestamp", timestamp)
            .header("x-ocx-nonce", nonce)
            .header("x-ocx-signature", Base64.getEncoder().encodeToString(signature))
            .header("x-ocx-protocol", "1")
            .build()
    }

    private suspend fun requestJson(method: String, path: String, body: JsonObject? = null, query: Map<String, String?> = emptyMap()): String =
        withContext(Dispatchers.IO) {
            val url = (connection.baseUrl + path).toHttpUrl().newBuilder().apply {
                query.forEach { (key, value) -> if (value != null) addQueryParameter(key, value) }
            }.build()
            val request = Request.Builder()
                .url(url)
                .method(method, body?.toString()?.toRequestBody(JSON))
                .build()
            signed.newCall(request).execute().use { response ->
                val text = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw parseError(response.code, text)
                text
            }
        }

    suspend fun health(): HealthDto = withContext(Dispatchers.IO) {
        val request = Request.Builder().url("${connection.baseUrl}/v1/health").get().build()
        client.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw parseError(response.code, text)
            OcxJson.decodeFromString<HealthDto>(text)
        }
    }

    suspend fun projects(): List<ProjectDto> = OcxJson.decodeFromString<ProjectListDto>(requestJson("GET", "/v1/projects")).projects

    suspend fun project(projectId: String): SingleProjectDto =
        OcxJson.decodeFromString(requestJson("GET", "/v1/projects/$projectId"))

    suspend fun worktrees(projectId: String): List<String> =
        OcxJson.decodeFromString<WorktreesDto>(requestJson("GET", "/v1/projects/$projectId/worktrees")).worktrees

    suspend fun sessions(projectId: String, search: String? = null, limit: Int = 50): List<SessionDto> =
        OcxJson.decodeFromString<SessionListDto>(
            requestJson(
                "GET",
                "/v1/projects/$projectId/sessions",
                query = buildMap {
                    put("limit", limit.toString())
                    if (!search.isNullOrBlank()) put("search", search)
                },
            ),
        ).sessions

    suspend fun commands(projectId: String): List<CommandDto> =
        OcxJson.decodeFromString<CommandListDto>(requestJson("GET", "/v1/projects/$projectId/commands")).commands

    suspend fun forms(projectId: String, sessionId: String): List<QuestionForm> {
        val response = Json.parseToJsonElement(
            requestJson("GET", "/v1/projects/$projectId/sessions/$sessionId/forms"),
        ).jsonObject
        val raw = response["forms"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty()
        return parseForms(raw, sessionId)
    }

    suspend fun replyForm(projectId: String, sessionId: String, formId: String, answer: JsonObject) {
        requestJson(
            "POST",
            "/v1/projects/$projectId/sessions/$sessionId/forms/$formId/reply",
            buildJsonObject { put("answer", answer) },
        )
    }

    suspend fun cancelForm(projectId: String, sessionId: String, formId: String, message: String? = null) {
        requestJson(
            "DELETE",
            "/v1/projects/$projectId/sessions/$sessionId/forms/$formId",
            query = if (message.isNullOrBlank()) emptyMap() else mapOf("message" to message),
        )
    }

    suspend fun runCommand(projectId: String, sessionId: String, name: String, text: String): String? {
        val response = Json.parseToJsonElement(
            requestJson(
                "POST",
                "/v1/projects/$projectId/sessions/$sessionId/command",
                buildJsonObject {
                    put("name", JsonPrimitive(name))
                    put("text", JsonPrimitive(text))
                },
            ),
        ).jsonObject
        return response["message"]?.let { runCatching { it.jsonPrimitive.content }.getOrNull() }?.takeIf { it.isNotBlank() }
    }

    suspend fun session(projectId: String, sessionId: String): SessionDto =
        OcxJson.decodeFromString<SingleSessionDto>(requestJson("GET", "/v1/projects/$projectId/sessions/$sessionId")).session

    suspend fun createSession(projectId: String, title: String?, agent: String?, model: ModelRefDto?, directory: String? = null): SessionDto {
        val body = buildJsonObject {
            if (!title.isNullOrBlank()) put("title", JsonPrimitive(title))
            if (!directory.isNullOrBlank()) put("directory", JsonPrimitive(directory))
            if (agent != null) put("agent", JsonPrimitive(agent))
            if (model != null) put("model", buildJsonObject {
                put("providerID", JsonPrimitive(model.providerID))
                put("id", JsonPrimitive(model.id))
                if (model.variant != null) put("variant", JsonPrimitive(model.variant))
            })
        }
        return OcxJson.decodeFromString<SingleSessionDto>(requestJson("POST", "/v1/projects/$projectId/sessions", body)).session
    }

    suspend fun renameSession(projectId: String, sessionId: String, title: String): SessionDto {
        val body = buildJsonObject { put("title", JsonPrimitive(title)) }
        return OcxJson.decodeFromString<SingleSessionDto>(
            requestJson("PATCH", "/v1/projects/$projectId/sessions/$sessionId", body),
        ).session
    }

    suspend fun messages(projectId: String, sessionId: String, limit: Int = 100, order: String = "asc"): List<JsonElement> =
        messagesPage(projectId, sessionId, limit, order).data

    suspend fun messagesPage(
        projectId: String,
        sessionId: String,
        limit: Int = 200,
        order: String = "desc",
        cursor: String? = null,
    ): MessageListDto =
        OcxJson.decodeFromString<MessageListDto>(
            requestJson(
                "GET",
                "/v1/projects/$projectId/sessions/$sessionId/messages",
                query = mapOf(
                    "limit" to limit.toString(),
                    // The engine rejects cursor+order together; the cursor
                    // token carries the order it was minted with.
                    "order" to if (cursor == null) order else null,
                    "cursor" to cursor,
                ),
            ),
        )

    suspend fun prompt(projectId: String, sessionId: String, text: String, clientMessageId: String, delivery: String = "steer"): JsonObject {
        val body = buildJsonObject {
            put("text", JsonPrimitive(text))
            put("id", JsonPrimitive(clientMessageId))
            put("delivery", JsonPrimitive(delivery))
        }
        return Json.parseToJsonElement(requestJson("POST", "/v1/projects/$projectId/sessions/$sessionId/prompt", body)).jsonObject
    }

    suspend fun interrupt(projectId: String, sessionId: String): Boolean {
        val result = Json.parseToJsonElement(
            requestJson("POST", "/v1/projects/$projectId/sessions/$sessionId/interrupt", buildJsonObject {}),
        ).jsonObject
        return result["interrupted"]?.jsonPrimitive?.content?.toBooleanStrictOrNull() ?: false
    }

    suspend fun approvals(projectId: String, sessionId: String): List<Approval> {
        val response = Json.parseToJsonElement(
            requestJson("GET", "/v1/projects/$projectId/sessions/$sessionId/permissions"),
        ).jsonObject
        val raw = response["approvals"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty()
        return raw.mapNotNull { parseApproval(it, sessionId, projectId) }
    }

    suspend fun projectApprovals(projectId: String): List<Approval> {
        val response = Json.parseToJsonElement(requestJson("GET", "/v1/projects/$projectId/approvals")).jsonObject
        val raw = response["data"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty()
        return raw.mapNotNull { parseApproval(it, it.string("sessionID") ?: "", projectId) }
    }

    suspend fun replyApproval(projectId: String, sessionId: String, approvalId: String, decision: String, confirmAlways: Boolean = false) {
        val body = buildJsonObject {
            put("decision", JsonPrimitive(decision))
            if (decision == "always") put("confirm", JsonPrimitive(confirmAlways))
        }
        requestJson("POST", "/v1/projects/$projectId/sessions/$sessionId/permissions/$approvalId/reply", body)
    }

    suspend fun agents(projectId: String): List<AgentOption> {
        val response = Json.parseToJsonElement(requestJson("GET", "/v1/projects/$projectId/agents")).jsonObject
        return parseAgents(response["agents"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty())
    }

    suspend fun models(projectId: String): List<ModelOption> {
        val response = Json.parseToJsonElement(requestJson("GET", "/v1/projects/$projectId/models")).jsonObject
        return parseModels(response["models"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty())
    }

    suspend fun switchAgent(projectId: String, sessionId: String, agent: String) {
        requestJson("POST", "/v1/projects/$projectId/sessions/$sessionId/agent", buildJsonObject { put("agent", JsonPrimitive(agent)) })
    }

    suspend fun switchModel(projectId: String, sessionId: String, model: ModelRefDto) {
        requestJson(
            "POST",
            "/v1/projects/$projectId/sessions/$sessionId/model",
            buildJsonObject {
                put("model", buildJsonObject {
                    put("providerID", JsonPrimitive(model.providerID))
                    put("id", JsonPrimitive(model.id))
                    if (model.variant != null) put("variant", JsonPrimitive(model.variant))
                })
            },
        )
    }

    suspend fun files(projectId: String, path: String): List<FileEntryDto> =
        OcxJson.decodeFromString<FileListDto>(
            requestJson("GET", "/v1/projects/$projectId/files", query = mapOf("path" to path)),
        ).entries

    suspend fun file(projectId: String, path: String): FileContentDto =
        OcxJson.decodeFromString(requestJson("GET", "/v1/projects/$projectId/file", query = mapOf("path" to path)))

    suspend fun hostRoots(projectId: String): HostRootsDto =
        OcxJson.decodeFromString(requestJson("GET", "/v1/projects/$projectId/host/roots"))

    suspend fun hostFiles(projectId: String, path: String): List<FileEntryDto> =
        OcxJson.decodeFromString<FileListDto>(
            requestJson("GET", "/v1/projects/$projectId/host/files", query = mapOf("path" to path)),
        ).entries

    suspend fun hostFile(projectId: String, path: String): FileContentDto =
        OcxJson.decodeFromString(requestJson("GET", "/v1/projects/$projectId/host/file", query = mapOf("path" to path)))

    suspend fun createHostFolder(projectId: String, parent: String, name: String): String {
        val response = Json.parseToJsonElement(
            requestJson(
                "POST",
                "/v1/projects/$projectId/host/folder",
                buildJsonObject {
                    put("parent", JsonPrimitive(parent))
                    put("name", JsonPrimitive(name))
                },
            ),
        ).jsonObject
        return response["path"]?.jsonPrimitive?.contentOrNull.orEmpty()
    }

    suspend fun gitStatus(projectId: String): List<StatusChangeDto> =
        OcxJson.decodeFromString<GitStatusDto>(requestJson("GET", "/v1/projects/$projectId/git/status")).changes

    suspend fun gitDiff(projectId: String, mode: String = "working"): List<DiffFileDto> =
        OcxJson.decodeFromString<DiffListDto>(
            requestJson("GET", "/v1/projects/$projectId/git/diff", query = mapOf("mode" to mode)),
        ).files

    suspend fun sessionDiff(projectId: String, sessionId: String): List<DiffFileDto> =
        OcxJson.decodeFromString<DiffListDto>(
            requestJson("GET", "/v1/projects/$projectId/sessions/$sessionId/diff"),
        ).files

    fun events(projectId: String, listener: EventSourceListener): EventSource {
        val url = (connection.baseUrl + "/v1/projects/$projectId/events").toHttpUrl()
        val request = Request.Builder().url(url).header("accept", "text/event-stream").get().build()
        // The event stream is long-lived: no call timeout at all, or the
        // shared 45s callTimeout would tear it down every 45 seconds.
        val sseClient = signed.newBuilder()
            .readTimeout(0, TimeUnit.MILLISECONDS)
            .callTimeout(0, TimeUnit.MILLISECONDS)
            .build()
        return EventSources.createFactory(sseClient).newEventSource(request, listener)
    }

    companion object {
        private val JSON = "application/json; charset=utf-8".toMediaType()

        fun baseClient(): OkHttpClient = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .callTimeout(45, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()

        fun validateBaseUrl(raw: String): HttpUrl {
            val normalized = raw.trim().trimEnd('/')
            val url = try {
                normalized.toHttpUrl()
            } catch (error: IllegalArgumentException) {
                throw RemoteApiException("Use an http:// or https:// base URL", code = "url")
            }
            if (url.username.isNotEmpty() || url.password.isNotEmpty()) throw RemoteApiException("URLs with credentials are not accepted")
            if (url.query != null || url.fragment != null) throw RemoteApiException("Use a base URL without query or fragment")
            if (url.encodedPath != "/") throw RemoteApiException("Use the server base URL without a path")
            if (url.scheme == "https") return url
            if (url.scheme != "http") throw RemoteApiException("Only HTTPS or private-network HTTP is accepted")
            val host = url.host.removePrefix("[").removeSuffix("]")
            val private = isLoopback(host) || host == "10.0.2.2" || isCgnat(host) ||
                isPrivateIpv4(host) || isPrivateIpv6(host) || isLocalHostname(host)
            if (!private) {
                throw RemoteApiException(
                    "Plain HTTP is limited to loopback, a private LAN address (10/8, 172.16/12, 192.168/16), a Tailscale 100.64.0.0/10 address, or a .local name. Use HTTPS for anything else.",
                )
            }
            return url
        }

        fun isLoopback(host: String): Boolean =
            host == "localhost" || host == "127.0.0.1" || host == "::1" || host == "0:0:0:0:0:0:0:1"

        private fun ipv4Parts(host: String): List<Int>? {
            val labels = host.split(".")
            if (labels.size != 4) return null
            // Every label must be numeric: mapNotNull would drop non-numeric
            // labels and accept public names like 10.0.0.1.attacker.example.
            val parts = labels.map { label -> label.toIntOrNull() ?: return null }
            if (parts.any { it !in 0..255 }) return null
            return parts
        }

        fun isCgnat(host: String): Boolean {
            val parts = ipv4Parts(host) ?: return false
            return parts[0] == 100 && parts[1] in 64..127
        }

        fun isPrivateIpv4(host: String): Boolean {
            val parts = ipv4Parts(host) ?: return false
            return parts[0] == 10 ||
                (parts[0] == 172 && parts[1] in 16..31) ||
                (parts[0] == 192 && parts[1] == 168) ||
                (parts[0] == 169 && parts[1] == 254)
        }

        fun isPrivateIpv6(host: String): Boolean {
            val value = host.lowercase()
            if (!value.contains(":")) return false
            // Unique-local fc00::/7 and link-local fe80::/10, including scoped
            // addresses such as fe80::1%wlan0.
            return value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80:")
        }

        fun isLocalHostname(host: String): Boolean {
            val value = host.lowercase()
            return value == "localhost" || value.endsWith(".local") || value.endsWith(".lan") ||
                value.endsWith(".home.arpa")
        }


        private fun parseError(status: Int, text: String): RemoteApiException {
            val body = runCatching { OcxJson.decodeFromString<ApiErrorBody>(text) }.getOrNull()
            return RemoteApiException(body?.error?.message ?: "Remote request failed (HTTP $status)", status, body?.error?.code ?: "error")
        }
    }
}

data class HealthProbe(val health: HealthDto, val latencyMs: Long)

class PairingApi(private val client: OkHttpClient = RemoteApi.baseClient()) {
    suspend fun health(baseUrl: String): HealthProbe = withContext(Dispatchers.IO) {
        val started = System.nanoTime()
        val request = Request.Builder().url("${baseUrl.trimEnd('/')}/v1/health").get().build()
        client.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val parsed = runCatching { OcxJson.decodeFromString<ApiErrorBody>(text) }.getOrNull()
                throw RemoteApiException(parsed?.error?.message ?: "Health check failed (HTTP ${response.code})", response.code)
            }
            HealthProbe(OcxJson.decodeFromString<HealthDto>(text), (System.nanoTime() - started) / 1_000_000)
        }
    }

    suspend fun pair(baseUrl: String, code: String, device: DeviceWire): PairingResponse = withContext(Dispatchers.IO) {
        val url = "${baseUrl.trimEnd('/')}/v1/pair".toHttpUrl()
        val body = OcxJson.encodeToString(PairingRequest(code = code, device = device)).toRequestBody("application/json".toMediaType())
        val request = Request.Builder().url(url).post(body).build()
        client.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val parsed = runCatching { OcxJson.decodeFromString<ApiErrorBody>(text) }.getOrNull()
                throw RemoteApiException(parsed?.error?.message ?: "Pairing failed (HTTP ${response.code})", response.code)
            }
            OcxJson.decodeFromString<PairingResponse>(text)
        }
    }

    suspend fun status(baseUrl: String, pairingId: String, pollToken: String): PairingStatus = withContext(Dispatchers.IO) {
        val url = "${baseUrl.trimEnd('/')}/v1/pair/$pairingId".toHttpUrl().newBuilder()
            .addQueryParameter("token", pollToken)
            .build()
        val request = Request.Builder().url(url).get().build()
        client.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val parsed = runCatching { OcxJson.decodeFromString<ApiErrorBody>(text) }.getOrNull()
                throw RemoteApiException(parsed?.error?.message ?: "Pairing status unavailable", response.code)
            }
            OcxJson.decodeFromString<PairingStatus>(text)
        }
    }
}
