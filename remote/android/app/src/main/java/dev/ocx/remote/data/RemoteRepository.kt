package dev.ocx.remote.data

import android.os.Build
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import java.util.UUID
import kotlin.random.Random

enum class ConnectionStatus { Disconnected, Connecting, Online, Degraded, Offline }

data class ChatState(
    val projectId: String,
    val sessionId: String,
    val session: SessionDto? = null,
    val messages: List<ChatEntry> = emptyList(),
    val approvals: List<Approval> = emptyList(),
    val agents: List<AgentOption> = emptyList(),
    val models: List<ModelOption> = emptyList(),
    val commands: List<CommandDto> = emptyList(),
    val forms: List<QuestionForm> = emptyList(),
    val selectedAgent: String? = null,
    val selectedModel: ModelRefDto? = null,
    val draft: String = "",
    val running: Boolean = false,
    val lastPromptAt: Long = 0,
    val loading: Boolean = true,
    val syncing: Boolean = false,
    val stopping: Boolean = false,
    val error: String? = null,
    val lastSync: Long = 0,
)

data class AppState(
    val connection: SavedConnection? = null,
    val status: ConnectionStatus = ConnectionStatus.Disconnected,
    val health: HealthDto? = null,
    val projects: List<ProjectDto> = emptyList(),
    val projectsLoading: Boolean = false,
    val sessions: Map<String, List<SessionDto>> = emptyMap(),
    val sessionsLoading: Boolean = false,
    val recentSessions: List<Pair<ProjectDto, SessionDto>> = emptyList(),
    val attention: List<Approval> = emptyList(),
    val chat: ChatState? = null,
    val activity: List<ActivityItem> = emptyList(),
    val lastSync: Long = 0,
    val error: String? = null,
    val pairing: PairingStage? = null,
)

sealed interface PairingStage {
    data object Preparing : PairingStage
    data object WaitingForApproval : PairingStage
    data object Verifying : PairingStage
    data object Connected : PairingStage
    data class Failed(val message: String) : PairingStage
}

data class PairingPayload(
    val serverUrl: String,
    val code: String,
    val fingerprint: String,
    val serverPublicKey: String,
) {
    companion object {
        fun parse(uri: String): PairingPayload {
            val parsed = runCatching { java.net.URI(uri.trim()) }.getOrNull()
                ?: throw RemoteApiException("Not an OCX pairing code")
            if (parsed.scheme != "ocx" || parsed.host != "pair") throw RemoteApiException("Not an OCX pairing code")
            val query = parsed.rawQuery?.split("&")?.mapNotNull { part ->
                val index = part.indexOf('=')
                if (index <= 0) null else part.substring(0, index) to java.net.URLDecoder.decode(part.substring(index + 1), "UTF-8")
            }?.toMap().orEmpty()
            if (query["v"] != "1") throw RemoteApiException("Unsupported pairing code version")
            val url = query["u"]?.trimEnd('/') ?: throw RemoteApiException("Pairing code has no address")
            val code = query["c"] ?: throw RemoteApiException("Pairing code is missing")
            val fingerprint = query["f"] ?: throw RemoteApiException("Pairing code has no server fingerprint")
            val publicKey = query["s"] ?: ""
            RemoteApi.validateBaseUrl(url)
            return PairingPayload(url, code, fingerprint, publicKey)
        }
    }
}

class RemoteRepository(
    private val store: SecureStore,
    private val keyStore: AndroidDeviceKeyStore,
    private val notifications: NotificationCenter,
    private val scope: CoroutineScope,
) {
    private val _state = MutableStateFlow(AppState(connection = activeConnection()))
    val state: StateFlow<AppState> = _state.asStateFlow()
    private var api: RemoteApi? = null
    private var eventSource: EventSource? = null
    private var eventGeneration = 0
    private var reloadJob: Job? = null
    @Volatile private var eventsEnabled = false
    private val deltaLock = Any()
    private val deltaBuffer = mutableMapOf<String, StringBuilder>()
    private var deltaFlush: Job? = null

    init {
        pruneExpiredConnections()
        _state.value = _state.value.copy(connection = activeConnection())
    }

    private fun pruneExpiredConnections() {
        val now = System.currentTimeMillis()
        for (connection in connections()) {
            val expiry = connection.expiresAt ?: continue
            val parsed = runCatching { java.time.Instant.parse(expiry).toEpochMilli() }.getOrNull() ?: continue
            if (parsed > now) continue
            runCatching { keyStore.delete(connection.id) }
            store.removeConnection(connection.id)
        }
    }

    fun activeConnection(): SavedConnection? {
        val active = store.activeId.value ?: return null
        return store.loadConnections().firstOrNull { it.id == active }
    }

    fun connections(): List<SavedConnection> = store.loadConnections()

    suspend fun connect() {
        val connection = activeConnection()
        if (connection == null) {
            _state.update { it.copy(connection = null, status = ConnectionStatus.Disconnected) }
            return
        }
        _state.update { it.copy(connection = connection, status = ConnectionStatus.Connecting, error = null) }
        val signer = keyStore.load(connection.id)
        if (signer == null) {
            _state.update { it.copy(status = ConnectionStatus.Offline, error = "Device key is missing. Pair this computer again.") }
            return
        }
        val validated = try {
            connection.copy(baseUrl = RemoteApi.validateBaseUrl(connection.baseUrl).toString().trimEnd('/'))
        } catch (error: Exception) {
            _state.update { it.copy(status = ConnectionStatus.Offline, error = error.message ?: "Saved server URL is invalid") }
            return
        }
        val candidate = RemoteApi(validated, signer)
        try {
            val health = candidate.health()
            if (connection.fingerprint.isNotBlank() && health.serverFingerprint != connection.fingerprint) {
                throw RemoteApiException("The computer identity changed. Pairing was refused.", code = "identity")
            }
            api = candidate
            _state.update {
                it.copy(
                    connection = validated,
                    status = ConnectionStatus.Online,
                    health = health,
                    lastSync = System.currentTimeMillis(),
                    error = null,
                )
            }
            loadProjects()
            loadHome()
        } catch (error: Exception) {
            api = null
            _state.update {
                it.copy(
                    status = ConnectionStatus.Offline,
                    error = error.message ?: "Connection failed",
                )
            }
        }
    }

    fun disconnect() {
        eventsEnabled = false
        eventSource?.cancel()
        eventSource = null
        api = null
        _state.update { it.copy(status = ConnectionStatus.Disconnected, chat = null) }
    }

    fun activate(id: String) {
        store.setActive(id)
        disconnect()
        _state.update { it.copy(connection = store.loadConnections().firstOrNull { connection -> connection.id == id }) }
        scope.launch { connect() }
    }

    fun removeConnection(id: String) {
        keyStore.delete(id)
        store.removeConnection(id)
        if (store.activeId.value == null) disconnect()
        else scope.launch { connect() }
    }

    suspend fun loadProjects() {
        val client = api ?: return
        _state.update { it.copy(projectsLoading = true) }
        runCatching { client.projects() }
            .onSuccess { projects ->
                _state.update {
                    it.copy(
                        projects = projects,
                        projectsLoading = false,
                        status = ConnectionStatus.Online,
                        lastSync = System.currentTimeMillis(),
                    )
                }
            }
            .onFailure { error ->
                _state.update { it.copy(projectsLoading = false, error = error.message) }
            }
    }

    suspend fun loadHome() {
        val client = api ?: return
        val projects = _state.value.projects
        if (projects.isEmpty()) return
        // Publish each project's slice as it arrives. Waiting for all four
        // projects (and their approval requests) made the home screen look empty
        // for several tunnel round trips.
        coroutineScope {
            projects.take(4).map { project ->
                async {
                    val sessions = runCatching { client.sessions(project.id, limit = 4) }.getOrDefault(emptyList())
                    if (sessions.isNotEmpty()) {
                        _state.update { state ->
                            val recent = (state.recentSessions.filterNot { it.first.id == project.id } + sessions.map { project to it })
                                .sortedByDescending { pair -> pair.second.time.long("updated") ?: 0L }
                                .take(8)
                            state.copy(recentSessions = recent, lastSync = System.currentTimeMillis())
                        }
                    }
                    val approvals = runCatching { client.projectApprovals(project.id) }.getOrDefault(emptyList())
                    if (approvals.isNotEmpty()) {
                        _state.update { state ->
                            val ids = approvals.map { it.id }.toSet()
                            state.copy(attention = state.attention.filterNot { it.id in ids } + approvals)
                        }
                    }
                }
            }.awaitAll()
        }
        _state.update { it.copy(lastSync = System.currentTimeMillis()) }
    }

    suspend fun loadSessions(projectId: String, search: String? = null) {
        val client = api ?: return
        _state.update { it.copy(sessionsLoading = true) }
        runCatching { client.sessions(projectId, search) }
            .onSuccess { sessions ->
                _state.update { it.copy(sessions = it.sessions + (projectId to sessions), sessionsLoading = false) }
            }
            .onFailure { error -> _state.update { it.copy(sessionsLoading = false, error = error.message) } }
    }

    suspend fun createSession(projectId: String, title: String?, agent: String?, model: ModelRefDto?, directory: String? = null): SessionDto? {
        val client = api ?: return null
        return runCatching { client.createSession(projectId, title, agent, model, directory) }
            .onSuccess { session ->
                _state.update {
                    val list = it.sessions[projectId].orEmpty()
                    it.copy(sessions = it.sessions + (projectId to (listOf(session) + list)))
                }
                loadHome()
            }
            .onFailure { error -> _state.update { it.copy(error = error.message) } }
            .getOrNull()
    }

    suspend fun openSession(projectId: String, sessionId: String) {
        val client = api ?: return
        eventsEnabled = false
        eventSource?.cancel()
        eventSource = null
        eventGeneration++
        _state.update {
            it.copy(
                chat = ChatState(
                    projectId = projectId,
                    sessionId = sessionId,
                    draft = store.draft(sessionId),
                ),
            )
        }
        eventsEnabled = true
        connectEvents(client, projectId, sessionId, eventGeneration)
        refreshSession(client, projectId, sessionId)
    }

    private suspend fun refreshSession(client: RemoteApi, projectId: String, sessionId: String) = coroutineScope {
        val existing = _state.value.chat?.takeIf { it.sessionId == sessionId }
        val sessionJob = async { runCatching { client.session(projectId, sessionId) }.getOrNull() }
        val messagesJob = async { runCatching { client.messages(projectId, sessionId, limit = 150) }.getOrDefault(emptyList<JsonElement>()) }
        val approvalsJob = async { runCatching { client.approvals(projectId, sessionId) }.getOrDefault(emptyList()) }
        val formsJob = async { runCatching { client.forms(projectId, sessionId) }.getOrDefault(emptyList()) }
        val agentsJob: Deferred<List<AgentOption>>? = if (existing?.agents.isNullOrEmpty()) async { runCatching { client.agents(projectId) }.getOrDefault(emptyList()) } else null
        val modelsJob: Deferred<List<ModelOption>>? = if (existing?.models.isNullOrEmpty()) async { runCatching { client.models(projectId) }.getOrDefault(emptyList()) } else null
        val commandsJob: Deferred<List<CommandDto>>? = if (existing?.commands.isNullOrEmpty()) async { runCatching { client.commands(projectId) }.getOrDefault(emptyList()) } else null
        val session = sessionJob.await()
        val messages = messagesJob.await()
        val chatMessages = parseChatMessages(messages)
        // Transcript first. Approvals and forms can take additional host round
        // trips and must not keep the conversation spinner on screen.
        _state.update { state ->
            val chat = state.chat ?: return@update state
            if (chat.sessionId != sessionId) return@update state
            val idle = session?.time?.long("idle") ?: 0L
            val freshPrompt = chat.lastPromptAt > 0 && System.currentTimeMillis() - chat.lastPromptAt < 20_000
            val running = session?.isBusy == true ||
                (chat.running && session != null && idle < chat.lastPromptAt && freshPrompt) ||
                (chat.running && session == null)
            state.copy(
                chat = chat.copy(
                    session = session ?: chat.session,
                    messages = chatMessages,
                    agents = existing?.agents.orEmpty(),
                    models = existing?.models.orEmpty(),
                    commands = existing?.commands.orEmpty(),
                    selectedAgent = session?.agent ?: chat.selectedAgent ?: existing?.agents?.firstOrNull()?.id,
                    selectedModel = session?.model ?: chat.selectedModel,
                    running = running,
                    loading = false,
                    syncing = false,
                    error = null,
                    lastSync = System.currentTimeMillis(),
                ),
            )
        }
        val approvals = approvalsJob.await()
        val forms = formsJob.await()
        _state.update { state ->
            val chat = state.chat ?: return@update state
            if (chat.sessionId != sessionId) return@update state
            state.copy(chat = chat.copy(approvals = approvals, forms = forms))
        }
        // Catalogs are slower than the transcript. Show the session first, then
        // enrich controls when the host has built its provider registry.
        val agents = agentsJob?.await() ?: existing?.agents.orEmpty()
        val models = modelsJob?.await() ?: existing?.models.orEmpty()
        val commands = commandsJob?.await() ?: existing?.commands.orEmpty()
        _state.update { state ->
            val chat = state.chat ?: return@update state
            if (chat.sessionId != sessionId) return@update state
            state.copy(
                chat = chat.copy(
                    agents = agents,
                    models = models,
                    commands = commands,
                    selectedAgent = session?.agent ?: chat.selectedAgent ?: agents.firstOrNull()?.id,
                ),
            )
        }
    }

    private fun connectEvents(client: RemoteApi, projectId: String, sessionId: String, generation: Int) {
        val listener = object : EventSourceListener() {
            override fun onOpen(eventSource: EventSource, response: Response) {
                if (generation != eventGeneration) return
                _state.update { it.copy(status = ConnectionStatus.Online) }
            }

            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                if (generation != eventGeneration || !eventsEnabled) return
                val obj = runCatching { kotlinx.serialization.json.Json.parseToJsonElement(data).jsonObject }.getOrNull() ?: return
                handleEvent(client, projectId, sessionId, obj)
            }

            override fun onClosed(eventSource: EventSource) {
                if (generation != eventGeneration || !eventsEnabled) return
                _state.update { it.copy(status = ConnectionStatus.Degraded) }
                reconnect(client, projectId, sessionId, generation)
            }

            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                if (generation != eventGeneration || !eventsEnabled) return
                _state.update { it.copy(status = ConnectionStatus.Degraded, error = t?.message) }
                reconnect(client, projectId, sessionId, generation)
            }
        }
        eventSource = runCatching { client.events(projectId, listener) }.getOrNull()
    }

    private fun reconnect(client: RemoteApi, projectId: String, sessionId: String, generation: Int) {
        scope.launch {
            delay(2500)
            if (generation != eventGeneration || !eventsEnabled) return@launch
            _state.update { it.copy(status = ConnectionStatus.Connecting, chat = it.chat?.copy(syncing = true)) }
            runCatching { refreshSession(client, projectId, sessionId) }
            if (generation == eventGeneration && eventsEnabled) {
                _state.update { it.copy(status = ConnectionStatus.Online) }
                connectEvents(client, projectId, sessionId, generation)
            }
        }
    }

    private fun handleEvent(client: RemoteApi, projectId: String, sessionId: String, event: JsonObject) {
        val type = event["type"]?.jsonPrimitive?.contentOrNull ?: return
        val data = event["data"] as? JsonObject ?: JsonObject(emptyMap())
        val eventSession = data["sessionID"]?.jsonPrimitive?.contentOrNull
        if (eventSession != null && eventSession != sessionId && type.startsWith("session.") && !type.startsWith("session.created")) return
        when (type) {
            "session.text.delta" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val delta = data["delta"]?.jsonPrimitive?.contentOrNull.orEmpty()
                queueTextDelta(messageId, delta)
            }
            "session.text.ended" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val text = data["text"]?.jsonPrimitive?.contentOrNull.orEmpty()
                flushDeltas()
                updateAssistant(messageId) { copy(text = text, streaming = false) }
            }
            "session.reasoning.delta" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val delta = data["delta"]?.jsonPrimitive?.contentOrNull.orEmpty()
                updateAssistant(messageId) { copy(reasoning = reasoning + delta) }
            }
            "session.status" -> {
                val status = data["status"]?.jsonObject?.get("type")?.jsonPrimitive?.contentOrNull
                _state.update { it.copy(chat = it.chat?.copy(running = status == "busy" || status == "retry")) }
            }
            "session.idle" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = false)) }
                scheduleReload(client, projectId, sessionId)
                notifications.notifyCompleted(client, projectId, sessionId, _state.value.chat?.session?.displayTitle ?: "Session")
                appendActivity(ActivityItem.Kind.Task, "Session finished", _state.value.chat?.session?.displayTitle, projectId, sessionId)
            }
            "session.execution.succeeded" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = false)) }
                scheduleReload(client, projectId, sessionId)
            }
            "session.execution.failed" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = false)) }
                notifications.notifyFailure(client, projectId, sessionId, _state.value.chat?.session?.displayTitle ?: "Session")
                appendActivity(ActivityItem.Kind.Error, "Session failed", _state.value.chat?.session?.displayTitle, projectId, sessionId)
                scheduleReload(client, projectId, sessionId)
            }
            "session.tool.called", "session.tool.progress", "session.tool.success", "session.tool.failed",
            "session.step.started", "session.step.ended", "session.step.failed",
            "session.inbox.enqueued", "session.inbox.delivered", "session.inbox.cancelled" -> {
                scheduleReload(client, projectId, sessionId)
                if (type == "session.tool.called") {
                    appendActivity(
                        ActivityItem.Kind.Tool,
                        data["name"]?.jsonPrimitive?.contentOrNull ?: "Tool started",
                        null,
                        projectId,
                        sessionId,
                    )
                }
            }
            "permission.asked" -> {
                val approval = parseApproval(data, sessionId, projectId) ?: return
                _state.update { state ->
                    val chat = state.chat
                    val approvals = (chat?.approvals.orEmpty().filterNot { it.id == approval.id } + approval)
                    val attention = (state.attention.filterNot { it.id == approval.id } + approval)
                    state.copy(chat = chat?.copy(approvals = approvals, running = true), attention = attention)
                }
                notifications.notifyApproval(client, projectId, sessionId, approval, _state.value.chat?.session?.displayTitle ?: "Session")
                appendActivity(ActivityItem.Kind.Approval, "Approval requested", approval.action, projectId, sessionId)
            }
            "form.created" -> {
                val form = (data["form"] as? JsonObject)?.let { parseForms(listOf(it), sessionId).firstOrNull() }
                if (form != null) {
                    _state.update { it.copy(chat = it.chat?.let { chat -> chat.copy(forms = chat.forms.filterNot { f -> f.id == form.id } + form) }) }
                    appendActivity(ActivityItem.Kind.Approval, "Question requested", form.title, projectId, sessionId)
                } else {
                    scheduleReload(client, projectId, sessionId)
                }
            }
            "form.replied", "form.cancelled" -> {
                val formId = data["id"]?.jsonPrimitive?.contentOrNull
                if (formId != null) {
                    _state.update { it.copy(chat = it.chat?.copy(forms = it.chat.forms.filterNot { f -> f.id == formId })) }
                }
                scheduleReload(client, projectId, sessionId)
            }
            "permission.replied" -> {
                val requestId = data["requestID"]?.jsonPrimitive?.contentOrNull ?: return
                _state.update { state ->
                    val chat = state.chat
                    state.copy(
                        chat = chat?.copy(approvals = chat.approvals.filterNot { it.id == requestId }),
                        attention = state.attention.filterNot { it.id == requestId },
                    )
                }
            }
            "session.created" -> {
                scope.launch { loadSessions(projectId) }
            }
            "session.deleted" -> {
                scope.launch { loadSessions(projectId) }
            }
        }
    }

    private fun updateAssistant(id: String, update: ChatEntry.Assistant.() -> ChatEntry.Assistant) {
        _state.update { state ->
            val chat = state.chat ?: return@update state
            val messages = chat.messages.map { entry ->
                if (entry is ChatEntry.Assistant && entry.id == id) entry.update() else entry
            }
            state.copy(chat = chat.copy(messages = messages))
        }
    }

    private fun scheduleReload(client: RemoteApi, projectId: String, sessionId: String) {
        reloadJob?.cancel()
        reloadJob = scope.launch {
            delay(1_200)
            if (_state.value.chat?.sessionId != sessionId) return@launch
            runCatching { refreshSession(client, projectId, sessionId) }
        }
    }

    private fun queueTextDelta(messageId: String, delta: String) {
        synchronized(deltaLock) {
            deltaBuffer.getOrPut(messageId) { StringBuilder() }.append(delta)
            if (deltaFlush?.isActive != true) {
                deltaFlush = scope.launch {
                    delay(35)
                    flushDeltas()
                }
            }
        }
    }

    private fun flushDeltas() {
        val pending = synchronized(deltaLock) {
            val copy = deltaBuffer.mapValues { it.value.toString() }
            deltaBuffer.clear()
            copy
        }
        if (pending.isEmpty()) return
        _state.update { state ->
            val chat = state.chat ?: return@update state
            val messages = chat.messages.map { entry ->
                if (entry is ChatEntry.Assistant && pending.containsKey(entry.id)) {
                    entry.copy(text = entry.text + pending.getValue(entry.id), streaming = true)
                } else entry
            }
            state.copy(chat = chat.copy(messages = messages))
        }
    }

    suspend fun runCommand(name: String, text: String = ""): Boolean {
        val client = api ?: return false
        val chat = _state.value.chat ?: return false
        val clean = name.trim().removePrefix("/")
        if (clean.isEmpty()) return false
        return runCatching {
            _state.update { it.copy(chat = it.chat?.copy(running = true, lastPromptAt = System.currentTimeMillis(), error = null)) }
            val output = client.runCommand(chat.projectId, chat.sessionId, clean, text)
            if (!output.isNullOrBlank()) {
                _state.update { state ->
                    val current = state.chat ?: return@update state
                    state.copy(
                        chat = current.copy(
                            messages = current.messages + ChatEntry.System(
                                id = "cmd_${newMessageId()}",
                                createdAt = System.currentTimeMillis(),
                                text = output,
                            ),
                        ),
                    )
                }
            }
            appendActivity(ActivityItem.Kind.Prompt, "/$clean", text.take(90), chat.projectId, chat.sessionId)
            scheduleReload(client, chat.projectId, chat.sessionId)
        }.onFailure { error ->
            _state.update { it.copy(chat = it.chat?.copy(running = false, error = error.message)) }
        }.isSuccess
    }

    suspend fun replyForm(form: QuestionForm, answer: JsonObject): Boolean {
        val client = api ?: return false
        val chat = _state.value.chat ?: return false
        return runCatching {
            client.replyForm(chat.projectId, chat.sessionId, form.id, answer)
            _state.update { it.copy(chat = it.chat?.copy(forms = it.chat.forms.filterNot { f -> f.id == form.id })) }
            appendActivity(ActivityItem.Kind.Approval, "Question answered", form.title, chat.projectId, chat.sessionId)
        }.onFailure { error -> _state.update { it.copy(chat = it.chat?.copy(error = error.message)) } }.isSuccess
    }

    suspend fun cancelForm(form: QuestionForm, message: String? = null): Boolean {
        val client = api ?: return false
        val chat = _state.value.chat ?: return false
        return runCatching {
            client.cancelForm(chat.projectId, chat.sessionId, form.id, message)
            _state.update { it.copy(chat = it.chat?.copy(forms = it.chat.forms.filterNot { f -> f.id == form.id })) }
        }.isSuccess
    }

    suspend fun sendPrompt(text: String, delivery: String = "steer"): Boolean {
        val client = api ?: return false
        val chat = _state.value.chat ?: return false
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return false
        val messageId = newMessageId()
        val optimistic = ChatEntry.User(
            id = messageId,
            createdAt = System.currentTimeMillis(),
            text = trimmed,
            delivery = DeliveryState.Sending,
        )
        _state.update {
            val current = it.chat ?: return@update it
            it.copy(chat = current.copy(messages = current.messages + optimistic, running = true, lastPromptAt = System.currentTimeMillis(), draft = "", error = null))
        }
        store.saveDraft(chat.sessionId, "")
        return try {
            client.prompt(chat.projectId, chat.sessionId, trimmed, messageId, delivery)
            _state.update { state ->
                val current = state.chat ?: return@update state
                val messages = current.messages.map { entry ->
                    if (entry is ChatEntry.User && entry.id == messageId) entry.copy(delivery = DeliveryState.Accepted) else entry
                }
                state.copy(chat = current.copy(messages = messages, running = true))
            }
            appendActivity(ActivityItem.Kind.Prompt, "Prompt sent", trimmed.take(90), chat.projectId, chat.sessionId)
            true
        } catch (error: Exception) {
            val ambiguous = error !is RemoteApiException || (error.status >= 500 || error.status == 0)
            _state.update { state ->
                val current = state.chat ?: return@update state
                val messages = current.messages.map { entry ->
                    if (entry is ChatEntry.User && entry.id == messageId) {
                        entry.copy(delivery = if (ambiguous) DeliveryState.Unknown else DeliveryState.Failed)
                    } else entry
                }
                state.copy(chat = current.copy(messages = messages, running = false, draft = trimmed, error = error.message))
            }
            store.saveDraft(chat.sessionId, trimmed)
            appendActivity(ActivityItem.Kind.Error, "Prompt not confirmed", error.message, chat.projectId, chat.sessionId)
            false
        }
    }

    fun saveDraft(text: String) {
        val chat = _state.value.chat ?: return
        _state.update { it.copy(chat = it.chat?.copy(draft = text)) }
        store.saveDraft(chat.sessionId, text)
    }

    suspend fun stop(): Boolean {
        val client = api ?: return false
        val chat = _state.value.chat ?: return false
        _state.update { it.copy(chat = it.chat?.copy(stopping = true, error = null)) }
        return runCatching {
            // A single interrupt can race the transition from admitted prompt to
            // active execution. Retry once, then wait for the host to report idle
            // instead of pretending the run stopped the moment the request returns.
            var interrupted = client.interrupt(chat.projectId, chat.sessionId)
            if (!interrupted) {
                delay(300)
                interrupted = client.interrupt(chat.projectId, chat.sessionId)
            }
            if (!interrupted) {
                throw RemoteApiException("The host reports no active run to stop.", code = "interrupt")
            }
            var latest = _state.value.chat?.session
            val deadline = System.currentTimeMillis() + 8_000
            while (System.currentTimeMillis() < deadline) {
                latest = runCatching { client.session(chat.projectId, chat.sessionId) }.getOrNull()
                if (latest == null || !latest.isBusy) break
                delay(400)
            }
            val stillRunning = latest?.isBusy == true
            _state.update { state ->
                val current = state.chat ?: return@update state
                state.copy(
                    chat = current.copy(
                        running = stillRunning,
                        stopping = false,
                        error = if (stillRunning) "The host is still stopping the run. Tap Stop again." else null,
                        session = latest ?: current.session,
                    ),
                )
            }
            if (!stillRunning) {
                appendActivity(ActivityItem.Kind.Task, "Generation stopped", null, chat.projectId, chat.sessionId)
            }
            !stillRunning
        }.onFailure { error ->
            _state.update { it.copy(chat = it.chat?.copy(stopping = false, error = error.message ?: "Stop failed")) }
        }.getOrDefault(false)
    }

    suspend fun replyApproval(approval: Approval, decision: String) {
        val client = api ?: return
        val chat = _state.value.chat ?: return
        runCatching { client.replyApproval(chat.projectId, chat.sessionId, approval.id, decision, decision == "always") }
            .onSuccess {
                _state.update { state ->
                    state.copy(
                        chat = state.chat?.copy(approvals = state.chat.approvals.filterNot { item -> item.id == approval.id }),
                        attention = state.attention.filterNot { item -> item.id == approval.id },
                    )
                }
                appendActivity(ActivityItem.Kind.Approval, "Approval $decision", approval.action, chat.projectId, chat.sessionId)
            }
            .onFailure { error -> _state.update { it.copy(error = error.message) } }
    }

    suspend fun switchAgent(agent: String) {
        val client = api ?: return
        val chat = _state.value.chat ?: return
        runCatching {
            client.switchAgent(chat.projectId, chat.sessionId, agent)
            _state.update { it.copy(chat = it.chat?.copy(selectedAgent = agent)) }
        }.onFailure { error -> _state.update { it.copy(error = error.message) } }
    }

    suspend fun switchModel(model: ModelRefDto) {
        val client = api ?: return
        val chat = _state.value.chat ?: return
        runCatching {
            client.switchModel(chat.projectId, chat.sessionId, model)
            _state.update { it.copy(chat = it.chat?.copy(selectedModel = model)) }
        }.onFailure { error -> _state.update { it.copy(error = error.message) } }
    }

    suspend fun worktrees(projectId: String): List<String> = api?.worktrees(projectId) ?: emptyList()

    suspend fun refreshChat() {
        val client = api ?: return
        val chat = _state.value.chat ?: return
        refreshSession(client, chat.projectId, chat.sessionId)
    }

    suspend fun files(projectId: String, path: String): List<FileEntryDto> =
        api?.files(projectId, path) ?: emptyList()

    suspend fun file(projectId: String, path: String): FileContentDto? =
        api?.file(projectId, path)

    suspend fun hostRoots(projectId: String): HostRootsDto =
        api?.hostRoots(projectId) ?: HostRootsDto()

    suspend fun hostFiles(projectId: String, path: String): List<FileEntryDto> =
        api?.hostFiles(projectId, path) ?: emptyList()

    suspend fun hostFile(projectId: String, path: String): FileContentDto? =
        api?.hostFile(projectId, path)

    suspend fun createHostFolder(projectId: String, parent: String, name: String): String? =
        api?.createHostFolder(projectId, parent, name)

    suspend fun gitStatus(projectId: String): List<StatusChangeDto> =
        api?.gitStatus(projectId) ?: emptyList()

    suspend fun gitDiff(projectId: String, mode: String = "working"): List<DiffFileDto> =
        api?.gitDiff(projectId, mode) ?: emptyList()

    suspend fun sessionDiff(projectId: String, sessionId: String): List<DiffFileDto> =
        api?.sessionDiff(projectId, sessionId) ?: emptyList()

    suspend fun refreshHome(force: Boolean = false) {
        if (!force && System.currentTimeMillis() - _state.value.lastSync < 15_000) return
        loadHome()
    }

    fun resetPairing() {
        _state.update { it.copy(pairing = null) }
    }

    suspend fun pair(
        payload: PairingPayload,
        deviceName: String,
        onStage: (PairingStage) -> Unit = {},
    ): SavedConnection {
        onStage(PairingStage.Preparing)
        _state.update { it.copy(pairing = PairingStage.Preparing) }
        val baseUrl = RemoteApi.validateBaseUrl(payload.serverUrl).toString().trimEnd('/')
        val connectionId = "conn_" + UUID.randomUUID().toString().replace("-", "").take(16)
        val signer = keyStore.create(connectionId)
        try {
            val pairingApi = PairingApi()
            val pair = pairingApi.pair(
                baseUrl,
                payload.code,
                DeviceWire(
                    name = deviceName.ifBlank { Build.MODEL },
                    platform = "Android ${Build.VERSION.RELEASE}",
                    publicKey = signer.publicKeyBase64,
                    appVersion = "${dev.ocx.remote.BuildConfig.VERSION_NAME}+${dev.ocx.remote.BuildConfig.VERSION_CODE}",
                ),
            )
            if (pair.server.fingerprint != payload.fingerprint) {
                throw RemoteApiException("The computer fingerprint does not match the pairing code", code = "identity")
            }
            if (payload.serverPublicKey.isNotBlank() && pair.server.publicKey != payload.serverPublicKey) {
                throw RemoteApiException("The computer public key does not match the pairing code", code = "identity")
            }
            onStage(PairingStage.WaitingForApproval)
            _state.update { it.copy(pairing = PairingStage.WaitingForApproval) }
            val expires = runCatching { java.time.Instant.parse(pair.expiresAt).toEpochMilli() }.getOrDefault(System.currentTimeMillis() + 300_000)
            var approved: PairingStatus? = null
            while (System.currentTimeMillis() < expires) {
                val status = pairingApi.status(baseUrl, pair.pairingId, pair.pollToken)
                if (status.status == "approved") {
                    approved = status
                    break
                }
                if (status.status == "rejected" || status.status == "expired") {
                    throw RemoteApiException("Pairing was ${status.status}. Create a new code on the computer.", code = "pairing")
                }
                delay(1000)
            }
            if (approved == null) throw RemoteApiException("Pairing expired before approval", code = "pairing")
            val device = approved.device ?: throw RemoteApiException("Approved pairing did not return a device", code = "pairing")
            onStage(PairingStage.Verifying)
            _state.update { it.copy(pairing = PairingStage.Verifying) }
            verifyServerProof(
                pair = pair,
                code = payload.code,
                deviceId = device.id,
                devicePublicKey = signer.publicKeyBase64,
                serverPublicKey = payload.serverPublicKey.ifBlank { pair.server.publicKey },
                expectedFingerprint = payload.fingerprint,
            )
            val connection = SavedConnection(
                id = connectionId,
                displayName = pair.server.name.ifBlank { remoteHost(payload.serverUrl) },
                baseUrl = baseUrl,
                fingerprint = pair.server.fingerprint,
                serverPublicKey = pair.server.publicKey,
                deviceId = device.id,
                deviceName = deviceName.ifBlank { Build.MODEL },
                platform = "Android ${Build.VERSION.RELEASE}",
                scopes = device.scopes,
                createdAt = device.createdAt ?: java.time.Instant.now().toString(),
                expiresAt = device.expiresAt,
            )
            store.saveConnection(connection)
            onStage(PairingStage.Connected)
            _state.update { it.copy(pairing = PairingStage.Connected) }
            disconnect()
            _state.update { it.copy(connection = connection, pairing = PairingStage.Connected) }
            connect()
            return connection
        } catch (error: Exception) {
            keyStore.delete(connectionId)
            onStage(PairingStage.Failed(error.message ?: "Pairing failed"))
            _state.update { it.copy(pairing = PairingStage.Failed(error.message ?: "Pairing failed")) }
            throw error
        }
    }

    private fun verifyServerProof(
        pair: PairingResponse,
        code: String,
        deviceId: String,
        devicePublicKey: String,
        serverPublicKey: String,
        expectedFingerprint: String,
    ) {
        val expected = expectedFingerprint
        if (serverPublicKey.isBlank() || pair.serverProof.isNullOrBlank() || pair.serverProofTimestamp == null) {
            throw RemoteApiException("The computer did not provide an identity proof", code = "identity")
        }
        if (!PairingProof.verify(
                code = code,
                deviceId = deviceId,
                devicePublicKey = devicePublicKey,
                serverPublicKey = serverPublicKey,
                expectedFingerprint = expected,
                responseFingerprint = pair.server.fingerprint,
                serverProof = pair.serverProof,
                timestamp = pair.serverProofTimestamp,
            )) {
            throw RemoteApiException("The computer identity proof is invalid", code = "identity")
        }
    }

    private fun remoteHost(url: String): String = runCatching { java.net.URI(url).host }.getOrNull() ?: "OCX host"

    private fun appendActivity(kind: ActivityItem.Kind, title: String, detail: String?, projectId: String?, sessionId: String?) {
        val chat = _state.value.chat
        _state.update {
            val item = ActivityItem(
                id = UUID.randomUUID().toString(),
                at = System.currentTimeMillis(),
                kind = kind,
                title = title,
                detail = detail,
                projectId = projectId ?: chat?.projectId,
                sessionId = sessionId ?: chat?.sessionId,
            )
            it.copy(activity = (listOf(item) + it.activity).take(200))
        }
    }

    private fun newMessageId(): String {
        val time = System.currentTimeMillis().toString(16).padStart(12, '0').takeLast(12)
        val alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
        val random = (1..14).map { alphabet[Random.nextInt(alphabet.length)] }.joinToString("")
        return "msg_$time$random"
    }
}
