package dev.ocx.remote.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

val OcxJson = Json {
    ignoreUnknownKeys = true
    isLenient = true
    explicitNulls = false
    encodeDefaults = true
}

@Serializable
data class HealthDto(
    val name: String = "OCX host",
    val protocol: Int = 1,
    val version: String = "unknown",
    val serverFingerprint: String = "",
    val publicKey: String? = null,
    val upstream: String? = null,
    val pairing: Boolean = false,
)

@Serializable
data class ProjectDto(
    val id: String,
    val name: String? = null,
    val directory: String,
    val vcs: String? = null,
    val time: JsonElement = JsonNull,
) {
    val displayName: String
        get() = name?.takeIf { it.isNotBlank() && it != id }
            ?: directory.trimEnd('/', '\\').substringAfterLast('/').substringAfterLast('\\').ifBlank { id.take(8) }
}

@Serializable
data class SessionDto(
    val id: String,
    val projectID: String,
    val title: String? = null,
    val parentID: String? = null,
    val agent: String? = null,
    val model: ModelRefDto? = null,
    val outcome: String? = null,
    val cost: Double? = null,
    val tokens: TokenUsageDto? = null,
    val time: JsonElement = JsonNull,
    val location: LocationDto? = null,
    val status: String? = null,
) {
    val displayTitle: String get() = title?.takeIf { it.isNotBlank() } ?: "Untitled session"
    val isBusy: Boolean
        get() {
            if (status == "busy" || status == "retry") return true
            val busy = time.long("busy") ?: return false
            val idle = time.long("idle")
            return idle == null || busy > idle
        }
}

@Serializable
data class TokenUsageDto(
    val input: Long = 0,
    val output: Long = 0,
    val reasoning: Long = 0,
    val cache: TokenCacheDto = TokenCacheDto(),
) {
    val total: Long get() = input + output + reasoning + cache.read + cache.write
}

@Serializable
data class TokenCacheDto(val read: Long = 0, val write: Long = 0)

@Serializable
data class LocationDto(val directory: String = "")

@Serializable
data class ModelRefDto(val providerID: String = "", val id: String = "", val variant: String? = null) {
    val label: String get() = if (providerID.isBlank()) id else "$providerID/$id"
}

@Serializable
data class WorktreeDto(val directory: String, val strategy: String? = null)

@Serializable
data class DeviceDto(
    val id: String,
    val name: String,
    val platform: String = "Android",
    val scopes: List<String> = emptyList(),
    val createdAt: String? = null,
    val lastSeenAt: String? = null,
    val expiresAt: String? = null,
    val revokedAt: String? = null,
    val appVersion: String? = null,
)

@Serializable
data class ServerIdentityDto(
    val name: String = "OCX host",
    val fingerprint: String = "",
    val publicKey: String = "",
    val version: String = "unknown",
    val protocolVersion: Int = 1,
)

@Serializable
data class PairingResponse(
    val pairingId: String,
    val pollToken: String,
    val expiresAt: String,
    val server: ServerIdentityDto,
    val serverProof: String? = null,
    val serverProofTimestamp: Long? = null,
    val status: String = "pending",
)

@Serializable
data class PairingStatus(
    val status: String,
    val expiresAt: String? = null,
    val device: DeviceDto? = null,
    val server: ServerIdentityDto? = null,
)

@Serializable
data class DeviceWire(
    val name: String,
    val platform: String,
    val publicKey: String,
    val appVersion: String,
)

@Serializable
data class PairingRequest(
    val code: String,
    val device: DeviceWire,
)

@Serializable
data class SavedConnection(
    val id: String,
    val displayName: String,
    val baseUrl: String,
    val fingerprint: String,
    val serverPublicKey: String,
    val deviceId: String,
    val deviceName: String,
    val platform: String,
    val scopes: List<String>,
    val createdAt: String,
    val expiresAt: String? = null,
)

@Serializable
data class ProjectListDto(val projects: List<ProjectDto> = emptyList())

@Serializable
data class SingleProjectDto(val project: ProjectDto, val worktrees: List<String> = emptyList())

@Serializable
data class WorktreesDto(val worktrees: List<String> = emptyList())

@Serializable
data class SessionListDto(val sessions: List<SessionDto> = emptyList(), val cursor: String? = null)

@Serializable
data class SingleSessionDto(val session: SessionDto)

@Serializable
data class MessageListDto(val data: List<JsonElement> = emptyList())

@Serializable
data class ModelListDto(val models: List<JsonElement> = emptyList())

@Serializable
data class AgentListDto(val agents: List<JsonElement> = emptyList())

@Serializable
data class ApprovalListDto(val approvals: List<JsonElement> = emptyList())

@Serializable
data class PermissionsDto(val data: List<JsonElement> = emptyList())

@Serializable
data class FileEntryDto(
    val path: String = "",
    val name: String = "",
    val type: String = "file",
) {
    val displayName: String get() = name.ifBlank { path.substringAfterLast('/') }
    val isDirectory: Boolean get() = type == "directory" || type == "dir"
}

@Serializable
data class HostRootDto(val path: String = "", val label: String = "")

@Serializable
data class HostRootsDto(val filesystem: String = "project", val roots: List<HostRootDto> = emptyList())

@Serializable
data class FileListDto(val entries: List<FileEntryDto> = emptyList())

@Serializable
data class FileContentDto(
    val path: String,
    val content: String,
    val encoding: String = "utf8",
    val contentType: String? = null,
    val size: Long = 0,
)

@Serializable
data class DiffFileDto(
    val file: String,
    val patch: String = "",
    val additions: Int = 0,
    val deletions: Int = 0,
    val status: String = "modified",
    val more: Boolean = false,
)

@Serializable
data class DiffListDto(val files: List<DiffFileDto> = emptyList(), val location: JsonElement = JsonNull)

@Serializable
data class StatusChangeDto(
    val file: String,
    val additions: Int = 0,
    val deletions: Int = 0,
    val status: String = "modified",
)

@Serializable
data class GitStatusDto(val changes: List<StatusChangeDto> = emptyList())

@Serializable
data class ApiErrorBody(val error: ApiErrorDetail? = null)

@Serializable
data class ApiErrorDetail(val code: String = "error", val message: String = "Remote request failed")

sealed interface ChatEntry {
    val id: String
    val createdAt: Long

    data class User(
        override val id: String,
        override val createdAt: Long,
        val text: String,
        val delivery: DeliveryState = DeliveryState.Accepted,
    ) : ChatEntry

    data class Assistant(
        override val id: String,
        override val createdAt: Long,
        val text: String = "",
        val reasoning: String = "",
        val tools: List<ToolPart> = emptyList(),
        val error: String? = null,
        val streaming: Boolean = false,
        val agent: String? = null,
        val model: String? = null,
    ) : ChatEntry

    data class System(
        override val id: String,
        override val createdAt: Long,
        val text: String,
    ) : ChatEntry

    data class Shell(
        override val id: String,
        override val createdAt: Long,
        val command: String,
        val status: String,
        val output: String = "",
    ) : ChatEntry
}

enum class DeliveryState { Draft, Sending, Accepted, Running, Completed, Failed, Unknown }

data class ToolPart(
    val id: String,
    val name: String,
    val status: String,
    val input: String = "",
    val output: String = "",
    val error: String? = null,
)

data class Approval(
    val id: String,
    val sessionId: String,
    val action: String,
    val resources: List<String>,
    val message: String? = null,
    val source: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
    val projectId: String? = null,
)

data class AgentOption(val id: String, val name: String, val description: String? = null)

data class ModelOption(
    val providerId: String,
    val id: String,
    val name: String,
    val context: Int? = null,
    val cost: String? = null,
) {
    val ref: ModelRefDto get() = ModelRefDto(providerId, id)
    val label: String get() = if (providerId.isBlank()) name else "$name  ·  $providerId"
}

data class ActivityItem(
    val id: String,
    val at: Long,
    val kind: Kind,
    val title: String,
    val detail: String? = null,
    val projectId: String? = null,
    val sessionId: String? = null,
) {
    enum class Kind { Prompt, Response, Tool, Approval, File, Task, Connection, Error }
}

fun JsonElement.string(key: String): String? {
    val obj = this as? JsonObject ?: return null
    return obj[key]?.let { if (it is JsonPrimitive && it.isString) it.content else it.toString().trim('"') }
}

fun JsonElement.long(key: String): Long? {
    val obj = this as? JsonObject ?: return null
    val value = obj[key] ?: return null
    return value.jsonPrimitive.contentOrNull?.toLongOrNull()
}

fun JsonElement.obj(key: String): JsonObject? = (this as? JsonObject)?.get(key)?.jsonObject

fun JsonElement.array(key: String): List<JsonElement>? = (this as? JsonObject)?.get(key)?.let { runCatching { it.jsonArray.toList() }.getOrNull() }

fun JsonElement.bool(key: String): Boolean? = (this as? JsonObject)?.get(key)?.jsonPrimitive?.booleanOrNull

fun JsonElement.int(key: String): Int? = (this as? JsonObject)?.get(key)?.jsonPrimitive?.intOrNull

fun parseChatMessages(raw: List<JsonElement>): List<ChatEntry> {
    val entries = mutableListOf<ChatEntry>()
    for (element in raw) {
        val obj = element as? JsonObject ?: continue
        val id = obj["id"]?.jsonPrimitive?.contentOrNull ?: continue
        val type = obj["type"]?.jsonPrimitive?.contentOrNull ?: continue
        val created = obj["time"]?.long("created") ?: 0L
        when (type) {
            "user" -> entries += ChatEntry.User(
                id = id,
                createdAt = created,
                text = obj["text"]?.jsonPrimitive?.contentOrNull.orEmpty(),
            )
            "assistant" -> {
                val content = obj["content"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty()
                val text = StringBuilder()
                val reasoning = StringBuilder()
                val tools = mutableListOf<ToolPart>()
                for (part in content) {
                    val partObj = part as? JsonObject ?: continue
                    when (partObj["type"]?.jsonPrimitive?.contentOrNull) {
                        "text" -> text.append(partObj["text"]?.jsonPrimitive?.contentOrNull.orEmpty())
                        "reasoning" -> reasoning.append(partObj["text"]?.jsonPrimitive?.contentOrNull.orEmpty())
                        "tool" -> tools += parseTool(partObj)
                    }
                }
                val error = obj["error"]?.let { if (it is JsonObject) it["message"]?.jsonPrimitive?.contentOrNull else null }
                entries += ChatEntry.Assistant(
                    id = id,
                    createdAt = created,
                    text = text.toString(),
                    reasoning = reasoning.toString(),
                    tools = tools,
                    error = error,
                    agent = obj["agent"]?.jsonPrimitive?.contentOrNull,
                    model = obj["model"]?.let { it.string("providerID")?.let { p -> "$p/${it.string("id")}" } },
                )
            }
            "system", "synthetic" -> entries += ChatEntry.System(
                id = id,
                createdAt = created,
                text = (obj["text"] ?: obj["description"])?.jsonPrimitive?.contentOrNull.orEmpty(),
            )
            "shell" -> entries += ChatEntry.Shell(
                id = id,
                createdAt = created,
                command = obj["command"]?.jsonPrimitive?.contentOrNull.orEmpty(),
                status = obj["status"]?.jsonPrimitive?.contentOrNull ?: "completed",
                output = obj["output"]?.let { if (it is JsonPrimitive) it.content else it.toString() }.orEmpty(),
            )
            "compaction" -> entries += ChatEntry.System(id, created, "Context compacted")
        }
    }
    return entries.sortedBy { it.createdAt }
}

fun parseTool(obj: JsonObject): ToolPart {
    val state = obj["state"] as? JsonObject
    val status = state?.get("status")?.jsonPrimitive?.contentOrNull ?: "running"
    val input = state?.get("input")?.let { if (it is JsonPrimitive) it.content else it.toString() }.orEmpty()
    val content = state?.get("content")?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty()
    val output = content.joinToString("\n") { part ->
        val partObj = part as? JsonObject ?: return@joinToString ""
        partObj["text"]?.jsonPrimitive?.contentOrNull
            ?: partObj["content"]?.jsonPrimitive?.contentOrNull
            ?: part.toString()
    }
    val error = state?.get("error")?.let {
        if (it is JsonObject) it["message"]?.jsonPrimitive?.contentOrNull else it.toString()
    }
    return ToolPart(
        id = obj["id"]?.jsonPrimitive?.contentOrNull ?: "",
        name = obj["name"]?.jsonPrimitive?.contentOrNull ?: "tool",
        status = status,
        input = input,
        output = output,
        error = error,
    )
}

fun parseApproval(element: JsonElement, sessionId: String, projectId: String? = null): Approval? {
    val obj = element as? JsonObject ?: return null
    val id = obj["id"]?.jsonPrimitive?.contentOrNull ?: return null
    val resources = obj["resources"]?.let { runCatching { it.jsonArray.mapNotNull { r -> r.jsonPrimitive.contentOrNull } }.getOrNull() }.orEmpty()
    return Approval(
        id = id,
        sessionId = obj["sessionID"]?.jsonPrimitive?.contentOrNull ?: sessionId,
        action = obj["action"]?.jsonPrimitive?.contentOrNull ?: "permission",
        resources = resources,
        message = obj["message"]?.jsonPrimitive?.contentOrNull,
        source = obj["source"]?.let { if (it is JsonObject) it["type"]?.jsonPrimitive?.contentOrNull else null },
        projectId = projectId,
    )
}

fun parseAgents(raw: List<JsonElement>): List<AgentOption> = raw.mapNotNull { element ->
    val obj = element as? JsonObject ?: return@mapNotNull null
    val id = obj["id"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
    val hidden = obj["hidden"]?.jsonPrimitive?.booleanOrNull ?: false
    if (hidden) return@mapNotNull null
    AgentOption(
        id = id,
        name = obj["name"]?.jsonPrimitive?.contentOrNull ?: id,
        description = obj["description"]?.jsonPrimitive?.contentOrNull,
    )
}

fun parseModels(raw: List<JsonElement>): List<ModelOption> = raw.mapNotNull { element ->
    val obj = element as? JsonObject ?: return@mapNotNull null
    val id = obj["id"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
    val provider = obj["providerID"]?.jsonPrimitive?.contentOrNull ?: ""
    val enabled = obj["enabled"]?.jsonPrimitive?.booleanOrNull ?: true
    if (!enabled) return@mapNotNull null
    ModelOption(
        providerId = provider,
        id = id,
        name = obj["name"]?.jsonPrimitive?.contentOrNull ?: id,
        context = obj["limit"]?.int("context"),
        cost = obj["cost"]?.let { cost ->
            runCatching { cost.jsonArray.firstOrNull()?.obj("input")?.jsonPrimitive?.contentOrNull }.getOrNull()
        },
    )
}

@Serializable
data class CommandDto(val name: String, val description: String? = null)

@Serializable
data class CommandListDto(val commands: List<CommandDto> = emptyList())

@Serializable
data class FormListDto(val forms: List<JsonElement> = emptyList())

@Serializable
data class FormDetailDto(val form: JsonElement? = null)

data class FormOption(val value: String, val label: String, val description: String? = null)

data class FormCondition(val key: String, val op: String, val value: JsonElement)

data class FormField(
    val key: String,
    val type: String,
    val title: String,
    val description: String? = null,
    val required: Boolean = false,
    val placeholder: String? = null,
    val defaultValue: JsonElement? = null,
    val options: List<FormOption> = emptyList(),
    val custom: Boolean = false,
    val minItems: Int? = null,
    val maxItems: Int? = null,
    val minimum: Double? = null,
    val maximum: Double? = null,
    val format: String? = null,
    val whenConditions: List<FormCondition> = emptyList(),
) {
    val isExternal: Boolean get() = type == "external"
    val isChoice: Boolean get() = options.isNotEmpty()
}

data class QuestionForm(
    val id: String,
    val sessionId: String,
    val title: String,
    val description: String? = null,
    val fields: List<FormField> = emptyList(),
    val status: String = "pending",
)

fun parseForms(raw: List<JsonElement>, sessionId: String): List<QuestionForm> = raw.mapNotNull { element ->
    val obj = element as? JsonObject ?: return@mapNotNull null
    val id = obj["id"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
    val status = obj["state"]?.let { if (it is JsonObject) it["status"]?.jsonPrimitive?.contentOrNull else null } ?: "pending"
    if (status != "pending") return@mapNotNull null
    val fields = obj["fields"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty().mapNotNull { parseFormField(it) }
    QuestionForm(
        id = id,
        sessionId = obj["sessionID"]?.jsonPrimitive?.contentOrNull ?: sessionId,
        title = obj["title"]?.jsonPrimitive?.contentOrNull ?: "Question",
        description = obj["description"]?.jsonPrimitive?.contentOrNull,
        fields = fields,
        status = status,
    )
}

fun parseFormField(element: JsonElement): FormField? {
    val obj = element as? JsonObject ?: return null
    val key = obj["key"]?.jsonPrimitive?.contentOrNull ?: return null
    val type = obj["type"]?.jsonPrimitive?.contentOrNull ?: return null
    if (type == "external") {
        return FormField(key, type, obj["title"]?.jsonPrimitive?.contentOrNull ?: "External question", obj["description"]?.jsonPrimitive?.contentOrNull)
    }
    val options = obj["options"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty().mapNotNull { option ->
        val item = option as? JsonObject ?: return@mapNotNull null
        val value = item["value"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
        FormOption(value, item["label"]?.jsonPrimitive?.contentOrNull ?: value, item["description"]?.jsonPrimitive?.contentOrNull)
    }
    val conditions = obj["when"]?.let { runCatching { it.jsonArray }.getOrNull() }.orEmpty().mapNotNull { condition ->
        val item = condition as? JsonObject ?: return@mapNotNull null
        val conditionKey = item["key"]?.jsonPrimitive?.contentOrNull ?: return@mapNotNull null
        FormCondition(
            key = conditionKey,
            op = item["op"]?.jsonPrimitive?.contentOrNull ?: "eq",
            value = item["value"] ?: JsonNull,
        )
    }
    return FormField(
        key = key,
        type = type,
        title = obj["title"]?.jsonPrimitive?.contentOrNull ?: key,
        description = obj["description"]?.jsonPrimitive?.contentOrNull,
        required = obj["required"]?.jsonPrimitive?.booleanOrNull ?: false,
        placeholder = obj["placeholder"]?.jsonPrimitive?.contentOrNull,
        defaultValue = obj["default"],
        options = options,
        custom = obj["custom"]?.jsonPrimitive?.booleanOrNull ?: false,
        minItems = obj["minItems"]?.jsonPrimitive?.intOrNull,
        maxItems = obj["maxItems"]?.jsonPrimitive?.intOrNull,
        minimum = obj["minimum"]?.jsonPrimitive?.contentOrNull?.toDoubleOrNull(),
        maximum = obj["maximum"]?.jsonPrimitive?.contentOrNull?.toDoubleOrNull(),
        format = obj["format"]?.jsonPrimitive?.contentOrNull,
        whenConditions = conditions,
    )
}

fun formFieldActive(field: FormField, answers: Map<String, JsonElement>): Boolean {
    if (field.whenConditions.isEmpty()) return true
    return field.whenConditions.all { condition ->
        val answer = answers[condition.key] ?: return@all false
        val actual = if (answer is kotlinx.serialization.json.JsonArray) answer.mapNotNull { it.jsonPrimitive.contentOrNull } else listOf(answer.jsonPrimitive.contentOrNull)
        val expected = condition.value.jsonPrimitive.contentOrNull
        when (condition.op) {
            "neq" -> actual.none { it == expected }
            else -> actual.any { it == expected }
        }
    }
}
