package dev.ocx.remote.data

import android.os.Build
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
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
    val earlierCursor: String? = null,
    val loadingEarlier: Boolean = false,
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
    private var reloadPending = false
    private var reloadProjectId: String? = null
    private var reloadSessionId: String? = null
    private var listReloadJob: Job? = null
    private var lastHomeLoadAt = 0L
    private var connectGeneration = 0
    private var pairingGeneration = 0
    private val approvalsByProject = mutableMapOf<String, List<Approval>>()
    private var reconnectJob: Job? = null
    private var reconnectAttempts = 0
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
            store.clearDraftsForConnection(connection.id)
            notifications.cancelForConnection(connection.id)
        }
    }

    fun activeConnection(): SavedConnection? {
        val active = store.activeId.value ?: return null
        return store.loadConnections().firstOrNull { it.id == active }
    }

    fun connections(): List<SavedConnection> = store.loadConnections()

    suspend fun connect() {
        val generation = ++connectGeneration
        val connection = activeConnection()
        if (connection == null) {
            if (generation == connectGeneration) {
                _state.update { state ->
                    if (state.connection == null) state
                    else AppState(connection = null, status = ConnectionStatus.Disconnected)
                }
            }
            return
        }
        if (store.activeId.value != connection.id) return
        _state.update { it.copy(connection = connection, status = ConnectionStatus.Connecting, error = null) }
        val signer = keyStore.load(connection.id)
        if (signer == null) {
            if (generation == connectGeneration) {
                _state.update { it.copy(status = ConnectionStatus.Offline, error = "Device key is missing. Pair this computer again.") }
            }
            return
        }
        val validated = try {
            connection.copy(baseUrl = RemoteApi.validateBaseUrl(connection.baseUrl).toString().trimEnd('/'))
        } catch (error: Exception) {
            if (generation == connectGeneration) {
                _state.update { it.copy(status = ConnectionStatus.Offline, error = error.message ?: "Saved server URL is invalid") }
            }
            return
        }
        val candidate = RemoteApi(validated, signer)
        try {
            val health = candidate.health()
            // The user may have switched or removed computers while the health
            // probe was in flight; a stale attempt must never overwrite the
            // newly active host's API or state.
            if (generation != connectGeneration || store.activeId.value != connection.id) return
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
            if (generation != connectGeneration || store.activeId.value != connection.id) return
            // A chat opened while offline (including from a cold-start deep
            // link) is resumed once the connection becomes usable.
            _state.value.chat?.let { chat -> openSession(chat.projectId, chat.sessionId) }
        } catch (error: Exception) {
            if (generation != connectGeneration || store.activeId.value != connection.id) return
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
        connectGeneration++
        eventsEnabled = false
        reconnectJob?.cancel()
        reconnectJob = null
        reconnectAttempts = 0
        reloadJob?.cancel()
        reloadPending = false
        eventSource?.cancel()
        eventSource = null
        api = null
        synchronized(approvalsByProject) { approvalsByProject.clear() }
        _state.update { it.copy(status = ConnectionStatus.Disconnected, chat = null) }
    }

    fun activate(id: String) {
        if (store.activeId.value == id) return
        val next = store.loadConnections().firstOrNull { connection -> connection.id == id }
        if (next == null) {
            _state.update { it.copy(error = "That saved computer no longer exists.") }
            return
        }
        store.setActive(id)
        disconnect()
        // Drop all cached host data; the new host must start from its own state.
        _state.value = AppState(connection = next, status = ConnectionStatus.Disconnected)
        scope.launch { connect() }
    }

    fun removeConnection(id: String) {
        val wasActive = store.activeId.value == id
        keyStore.delete(id)
        store.removeConnection(id)
        store.clearDraftsForConnection(id)
        notifications.cancelForConnection(id)
        if (!wasActive) return
        disconnect()
        val next = activeConnection()
        _state.value = AppState(connection = next, status = ConnectionStatus.Disconnected)
        if (next != null) scope.launch { connect() }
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
        // Event-driven reloads call this directly; without a floor, a burst of
        // session events fans out to two requests per project every time.
        val now = System.currentTimeMillis()
        if (now - lastHomeLoadAt < 10_000) return
        lastHomeLoadAt = now
        // Publish each project's slice as it arrives. Waiting for all four
        // projects (and their approval requests) made the home screen look empty
        // for several tunnel round trips.
        coroutineScope {
            // Load every visible project in small parallel batches. Capping
            // this to the first few projects/sessions made most of the host
            // library invisible from the phone.
            projects.chunked(4).forEach { batch ->
            batch.map { project ->
                async {
                    val sessions = runCatching { client.sessions(project.id, limit = 20) }.getOrDefault(emptyList())
                    if (sessions.isNotEmpty()) {
                        _state.update { state ->
                            val recent = (state.recentSessions.filterNot { it.first.id == project.id } + sessions.map { project to it })
                                .sortedByDescending { pair -> pair.second.time.long("updated") ?: 0L }
                                .take(100)
                            state.copy(recentSessions = recent, lastSync = System.currentTimeMillis())
                        }
                    }
                    // A successful empty response means the project currently
                    // has no pending approvals, so replace that project's set
                    // instead of unioning and leaving stale actionable rows.
                    val approvals = runCatching { client.projectApprovals(project.id) }.getOrNull()
                    if (approvals != null) {
                        synchronized(approvalsByProject) {
                            approvalsByProject[project.id] = approvals
                            val merged = approvalsByProject.values.flatten().distinctBy { it.id }
                            _state.update { state -> state.copy(attention = merged) }
                        }
                    }
                }
            }.awaitAll()
            }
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

    suspend fun renameSession(projectId: String, sessionId: String, title: String): String? {
        val client = api ?: return "Not connected to the host."
        val clean = title.trim().take(200)
        if (clean.isEmpty()) return "Session name cannot be empty."
        return runCatching { client.renameSession(projectId, sessionId, clean) }
            .fold(
                onSuccess = { renamed ->
                    _state.update { state ->
                        val sessions = state.sessions.mapValues { (_, list) ->
                            list.map { if (it.id == sessionId) renamed else it }
                        }
                        val recent = state.recentSessions.map { (project, session) ->
                            if (session.id == sessionId) project to renamed else project to session
                        }
                        val chat = state.chat?.takeIf { it.sessionId == sessionId }?.let {
                            it.copy(session = renamed)
                        }
                        state.copy(sessions = sessions, recentSessions = recent, chat = chat ?: state.chat)
                    }
                    null
                },
                onFailure = { error -> error.message ?: "Rename failed." },
            )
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
        eventsEnabled = false
        reconnectJob?.cancel()
        reconnectJob = null
        reconnectAttempts = 0
        reloadJob?.cancel()
        reloadPending = false
        eventSource?.cancel()
        eventSource = null
        eventGeneration++
        _state.update { state ->
            state.copy(
                chat = ChatState(
                    projectId = projectId,
                    sessionId = sessionId,
                    draft = store.draft(sessionId, state.connection?.id),
                ),
            )
        }
        // If the API is not connected yet (cold start or offline), keep the chat
        // screen in its loading state; connect() resumes this session once it is
        // online instead of leaving the screen stuck forever.
        val client = api ?: return
        eventsEnabled = true
        connectEvents(client, projectId, sessionId, eventGeneration)
        refreshSession(client, projectId, sessionId)
    }

    private suspend fun refreshSession(client: RemoteApi, projectId: String, sessionId: String) = coroutineScope {
        val existing = _state.value.chat?.takeIf { it.sessionId == sessionId }
        val sessionJob = async { runCatching { client.session(projectId, sessionId) }.getOrNull() }
        val messagesJob = async {
            runCatching { client.messagesPage(projectId, sessionId, limit = 200, order = "desc") }
        }
        val approvalsJob = async { runCatching { client.approvals(projectId, sessionId) }.getOrDefault(emptyList()) }
        val formsJob = async { runCatching { client.forms(projectId, sessionId) }.getOrDefault(emptyList()) }
        val agentsJob: Deferred<List<AgentOption>>? = if (existing?.agents.isNullOrEmpty()) async { runCatching { client.agents(projectId) }.getOrDefault(emptyList()) } else null
        val modelsJob: Deferred<List<ModelOption>>? = if (existing?.models.isNullOrEmpty()) async { runCatching { client.models(projectId) }.getOrDefault(emptyList()) } else null
        val commandsJob: Deferred<List<CommandDto>>? = if (existing?.commands.isNullOrEmpty()) async { runCatching { client.commands(projectId) }.getOrDefault(emptyList()) } else null
        val session = sessionJob.await()
        val pageResult = messagesJob.await()
        val fetched = runCatching {
            parseChatMessages(pageResult.getOrNull()?.data?.asReversed().orEmpty())
        }.getOrDefault(emptyList())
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
            val merged = mergeTranscript(chat.messages, fetched, pageResult.isSuccess)
            state.copy(
                chat = chat.copy(
                    session = session ?: chat.session,
                    messages = merged,
                    earlierCursor = pageResult.getOrNull()?.cursor?.next ?: chat.earlierCursor,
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

    /**
     * Merge a freshly fetched latest page into the on-screen transcript.
     * Older pages already loaded stay in front; not-yet-persisted streaming
     * entries stay at the end. On fetch failure keep what is on screen.
     */
    private fun mergeTranscript(
        existing: List<ChatEntry>,
        fetched: List<ChatEntry>,
        success: Boolean,
    ): List<ChatEntry> {
        if (!success || fetched.isEmpty()) return existing
        val fetchedIds = fetched.map { it.id }.toSet()
        val firstAt = fetched.firstOrNull()?.createdAt ?: Long.MAX_VALUE
        val lastAt = fetched.lastOrNull()?.createdAt ?: Long.MIN_VALUE
        val prefix = existing.filter { it.id !in fetchedIds && it.createdAt <= firstAt }
        val suffix = existing.filter { it.id !in fetchedIds && it.createdAt >= lastAt }
        return prefix + fetched + suffix
    }

    suspend fun loadEarlierMessages(): Int {
        val client = api ?: return 0
        val chat = _state.value.chat ?: return 0
        val cursor = chat.earlierCursor ?: return 0
        if (chat.loadingEarlier) return 0
        _state.update { it.copy(chat = it.chat?.copy(loadingEarlier = true)) }
        val page = runCatching {
            client.messagesPage(chat.projectId, chat.sessionId, limit = 200, order = "desc", cursor = cursor)
        }.getOrNull()
        if (page == null) {
            _state.update { it.copy(chat = it.chat?.copy(loadingEarlier = false)) }
            return 0
        }
        val older = runCatching { parseChatMessages(page.data.asReversed()) }.getOrDefault(emptyList())
        var added = 0
        _state.update { state ->
            val current = state.chat?.takeIf { it.sessionId == chat.sessionId } ?: return@update state
            val known = current.messages.map { it.id }.toSet()
            val fresh = older.filter { it.id !in known }
            added = fresh.size
            state.copy(
                chat = current.copy(
                    messages = fresh + current.messages,
                    // For newest-first pages the older-page cursor is `next`.
                    earlierCursor = page.cursor?.next,
                    loadingEarlier = false,
                ),
            )
        }
        return added
    }

    private fun rememberApproval(projectId: String, approval: Approval) {
        synchronized(approvalsByProject) {
            val existing = approvalsByProject[projectId].orEmpty()
            approvalsByProject[projectId] = existing.filterNot { it.id == approval.id } + approval
        }
    }

    private fun forgetApproval(approvalId: String) {
        synchronized(approvalsByProject) {
            approvalsByProject.keys.toList().forEach { key ->
                approvalsByProject[key] = approvalsByProject[key].orEmpty().filterNot { it.id == approvalId }
            }
        }
    }

    private fun connectEvents(client: RemoteApi, projectId: String, sessionId: String, generation: Int) {
        val listener = object : EventSourceListener() {
            override fun onOpen(eventSource: EventSource, response: Response) {
                if (generation != eventGeneration) return
                reconnectAttempts = 0
                _state.update { state ->
                    state.copy(
                        status = ConnectionStatus.Online,
                        chat = state.chat?.copy(syncing = false),
                    )
                }
            }

            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                if (generation != eventGeneration || !eventsEnabled) return
                val obj = runCatching { kotlinx.serialization.json.Json.parseToJsonElement(data).jsonObject }.getOrNull() ?: return
                // A malformed or hostile event frame must not terminate the app.
                runCatching { handleEvent(client, projectId, sessionId, obj) }
            }

            override fun onClosed(eventSource: EventSource) {
                if (generation != eventGeneration || !eventsEnabled) return
                // Transient stream drops (tunnel idle timeouts, network
                // handoffs) reconnect quietly in the background; the banner
                // only appears if the host stays unreachable.
                _state.update { it.copy(chat = it.chat?.copy(syncing = true)) }
                scheduleReconnect(client, projectId, sessionId, generation)
            }

            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                if (generation != eventGeneration || !eventsEnabled) return
                _state.update { it.copy(chat = it.chat?.copy(syncing = true)) }
                scheduleReconnect(client, projectId, sessionId, generation)
            }
        }
        eventSource = runCatching { client.events(projectId, listener) }.getOrNull()
    }

    private fun scheduleReconnect(client: RemoteApi, projectId: String, sessionId: String, generation: Int) {
        if (reconnectJob?.isActive == true) return
        reconnectJob = scope.launch {
            while (generation == eventGeneration && eventsEnabled) {
                reconnectAttempts++
                val backoff = minOf(15_000L, 1_000L shl minOf(reconnectAttempts - 1, 4))
                delay(backoff)
                if (generation != eventGeneration || !eventsEnabled) return@launch
                _state.update { it.copy(chat = it.chat?.copy(syncing = true)) }
                val reachable = runCatching { client.session(projectId, sessionId) }.isSuccess
                if (!reachable) {
                    if (reconnectAttempts >= 3) {
                        _state.update { it.copy(status = ConnectionStatus.Degraded) }
                    }
                    continue
                }
                refreshSession(client, projectId, sessionId)
                if (generation != eventGeneration || !eventsEnabled) return@launch
                reconnectAttempts = 0
                _state.update { it.copy(status = ConnectionStatus.Online) }
                connectEvents(client, projectId, sessionId, generation)
                return@launch
            }
        }
    }

    private fun handleEvent(client: RemoteApi, projectId: String, sessionId: String, event: JsonObject) {
        val type = (event["type"] as? kotlinx.serialization.json.JsonPrimitive)?.contentOrNull ?: return
        val data = event["data"] as? JsonObject ?: JsonObject(emptyMap())
        val eventSession = (data["sessionID"] as? kotlinx.serialization.json.JsonPrimitive)?.contentOrNull
        val listAffecting = type in setOf(
            "session.created", "session.deleted", "session.renamed", "session.archived", "session.unarchived",
        )
        if (eventSession != null && eventSession != sessionId && type.startsWith("session.") && !listAffecting) return
        when (type) {
            "session.text.started" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                ensureAssistant(messageId)
            }
            "session.text.delta" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val delta = data["delta"]?.jsonPrimitive?.contentOrNull.orEmpty()
                ensureAssistant(messageId)
                queueTextDelta(messageId, delta)
            }
            "session.text.ended" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val text = data["text"]?.jsonPrimitive?.contentOrNull.orEmpty()
                flushDeltas()
                ensureAssistant(messageId)
                updateAssistant(messageId) { copy(text = text, streaming = false) }
            }
            "session.reasoning.started" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                ensureAssistant(messageId)
            }
            "session.reasoning.delta" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val delta = data["delta"]?.jsonPrimitive?.contentOrNull.orEmpty()
                ensureAssistant(messageId)
                updateAssistant(messageId) { copy(reasoning = reasoning + delta) }
            }
            "session.reasoning.ended" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val text = data["text"]?.jsonPrimitive?.contentOrNull.orEmpty()
                ensureAssistant(messageId)
                updateAssistant(messageId) { copy(reasoning = text) }
            }
            "session.tool.input.started" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val toolId = data["id"]?.jsonPrimitive?.contentOrNull ?: return
                upsertTool(messageId, toolId, name = data["name"]?.jsonPrimitive?.contentOrNull, status = "running", input = "")
            }
            "session.tool.input.delta" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val toolId = data["id"]?.jsonPrimitive?.contentOrNull ?: return
                val delta = data["delta"]?.jsonPrimitive?.contentOrNull.orEmpty()
                ensureAssistant(messageId)
                _state.update { state ->
                    val chat = state.chat ?: return@update state
                    val messages = chat.messages.map { entry ->
                        if (entry is ChatEntry.Assistant && entry.id == messageId) {
                            entry.copy(tools = entry.tools.map { tool ->
                                if (tool.id == toolId) tool.copy(input = tool.input + delta) else tool
                            })
                        } else entry
                    }
                    state.copy(chat = chat.copy(messages = messages))
                }
            }
            "session.tool.input.ended" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val toolId = data["id"]?.jsonPrimitive?.contentOrNull ?: return
                upsertTool(messageId, toolId, input = data["text"]?.jsonPrimitive?.contentOrNull.orEmpty())
            }
            "session.tool.called" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val toolId = data["id"]?.jsonPrimitive?.contentOrNull ?: return
                upsertTool(
                    messageId,
                    toolId,
                    name = data["name"]?.jsonPrimitive?.contentOrNull,
                    status = "running",
                    input = data["input"]?.toString(),
                )
                scheduleReload(client, projectId, sessionId)
                appendActivity(
                    ActivityItem.Kind.Tool,
                    data["name"]?.jsonPrimitive?.contentOrNull ?: "Tool started",
                    null,
                    projectId,
                    sessionId,
                )
            }
            "session.tool.success" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val toolId = data["id"]?.jsonPrimitive?.contentOrNull ?: return
                upsertTool(messageId, toolId, status = "completed", output = toolOutputText(data))
                scheduleReload(client, projectId, sessionId)
            }
            "session.tool.failed" -> {
                val messageId = data["assistantMessageID"]?.jsonPrimitive?.contentOrNull ?: return
                val toolId = data["id"]?.jsonPrimitive?.contentOrNull ?: return
                upsertTool(
                    messageId,
                    toolId,
                    status = "failed",
                    output = toolOutputText(data),
                    error = data["error"]?.toString()?.take(500),
                )
                scheduleReload(client, projectId, sessionId)
            }
            "session.renamed" -> {
                val title = data["title"]?.jsonPrimitive?.contentOrNull.orEmpty()
                if (title.isNotBlank() && eventSession != null) {
                    _state.update { state ->
                        fun SessionDto.withTitle(value: String) = if (id == eventSession) copy(title = value) else this
                        val sessions = state.sessions.mapValues { (_, list) -> list.map { it.withTitle(title) } }
                        val recent = state.recentSessions.map { (project, session) -> project to session.withTitle(title) }
                        val chat = state.chat?.takeIf { it.sessionId == eventSession }?.let {
                            it.copy(session = it.session?.copy(title = title))
                        }
                        state.copy(
                            sessions = sessions,
                            recentSessions = recent,
                            chat = chat ?: state.chat,
                        )
                    }
                }
                scheduleListReload(projectId)
            }
            "session.agent.selected" -> {
                val agent = data["agent"]?.jsonPrimitive?.contentOrNull ?: return
                _state.update { state ->
                    val chat = state.chat ?: return@update state
                    state.copy(chat = chat.copy(selectedAgent = agent, session = chat.session?.copy(agent = agent)))
                }
            }
            "session.model.selected" -> {
                val modelObject = data["model"]?.jsonObject ?: return
                val model = ModelRefDto(
                    providerID = modelObject["providerID"]?.jsonPrimitive?.contentOrNull.orEmpty(),
                    id = modelObject["id"]?.jsonPrimitive?.contentOrNull.orEmpty(),
                    variant = modelObject["variant"]?.jsonPrimitive?.contentOrNull,
                )
                if (model.id.isBlank()) return
                _state.update { state ->
                    val chat = state.chat ?: return@update state
                    state.copy(chat = chat.copy(selectedModel = model, session = chat.session?.copy(model = model)))
                }
            }
            "session.execution.started" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = true)) }
            }
            "session.execution.interrupted" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = false)) }
                scheduleReload(client, projectId, sessionId)
            }
            "session.retry.scheduled" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = true)) }
            }
            "session.compaction.started", "session.compaction.delta" -> {
                _state.update { it.copy(chat = it.chat?.copy(running = true)) }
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
            "session.tool.progress",
            "session.step.started", "session.step.ended", "session.step.failed", "session.step.first-token", "session.step.streamed",
            "session.inbox.enqueued", "session.inbox.delivered", "session.inbox.cancelled", "session.inbox.delivery.changed",
            "session.shell.started", "session.shell.ended",
            "session.compaction.ended", "session.compaction.failed",
            "session.metadata.updated", "session.message.content.updated",
            "session.usage.recorded", "session.usage.updated",
            "session.instructions.updated", "session.synthetic", "session.skill.activated",
            "session.permissions", "session.viewed", "session.moved", "session.forked",
            "session.revert.staged", "session.revert.cleared", "session.revert.committed" -> {
                scheduleReload(client, projectId, sessionId)
            }
            "permission.asked" -> {
                val approval = parseApproval(data, sessionId, projectId) ?: return
                // A project event stream carries events for every session in the
                // project. Only the open chat may surface this approval inline;
                // cross-session requests stay in Home attention and notify with
                // their own session ID so consent is never misattributed.
                val belongsToOpenChat = approval.sessionId == sessionId
                rememberApproval(projectId, approval)
                _state.update { state ->
                    val chat = state.chat
                    val open = chat != null && chat.sessionId == approval.sessionId
                    val approvals = if (open) chat!!.approvals.filterNot { it.id == approval.id } + approval else chat?.approvals.orEmpty()
                    val updatedChat = when {
                        chat == null -> null
                        open -> chat.copy(approvals = approvals, running = true)
                        else -> chat
                    }
                    state.copy(
                        chat = updatedChat,
                        attention = state.attention.filterNot { it.id == approval.id } + approval,
                    )
                }
                val title = if (belongsToOpenChat) _state.value.chat?.session?.displayTitle ?: "Session" else "Session"
                notifications.notifyApproval(client, projectId, approval.sessionId, approval, title, _state.value.connection?.id)
                appendActivity(ActivityItem.Kind.Approval, "Approval requested", approval.action, projectId, approval.sessionId)
            }
            "form.created" -> {
                val form = (data["form"] as? JsonObject)?.let { parseForms(listOf(it), sessionId).firstOrNull() }
                if (form != null) {
                    if (form.sessionId == sessionId) {
                        _state.update { state ->
                            val chat = state.chat?.takeIf { it.sessionId == sessionId } ?: return@update state
                            state.copy(chat = chat.copy(forms = chat.forms.filterNot { f -> f.id == form.id } + form))
                        }
                    }
                    appendActivity(ActivityItem.Kind.Approval, "Question requested", form.title, projectId, form.sessionId)
                } else if (eventSession == null || eventSession == sessionId) {
                    scheduleReload(client, projectId, sessionId)
                }
            }
            "form.replied", "form.cancelled" -> {
                if (eventSession != null && eventSession != sessionId) return
                val formId = (data["id"] as? kotlinx.serialization.json.JsonPrimitive)?.contentOrNull
                if (formId != null) {
                    _state.update { state ->
                        val chat = state.chat?.takeIf { it.sessionId == sessionId } ?: return@update state
                        state.copy(chat = chat.copy(forms = chat.forms.filterNot { f -> f.id == formId }))
                    }
                }
                scheduleReload(client, projectId, sessionId)
            }
            "permission.replied" -> {
                val requestId = (data["requestID"] as? kotlinx.serialization.json.JsonPrimitive)?.contentOrNull ?: return
                forgetApproval(requestId)
                _state.update { state ->
                    val chat = state.chat
                    state.copy(
                        chat = chat?.copy(approvals = chat.approvals.filterNot { it.id == requestId }),
                        attention = state.attention.filterNot { it.id == requestId },
                    )
                }
                notifications.cancelApproval(requestId)
            }
            "session.created", "session.deleted", "session.archived", "session.unarchived" -> {
                scheduleListReload(projectId)
                if (type == "session.deleted" && eventSession == sessionId) {
                    _state.update { it.copy(chat = it.chat?.copy(running = false)) }
                }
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

    private fun ensureAssistant(messageId: String) {
        _state.update { state ->
            val chat = state.chat ?: return@update state
            if (chat.messages.any { it is ChatEntry.Assistant && it.id == messageId }) {
                state
            } else {
                val entry = ChatEntry.Assistant(
                    id = messageId,
                    createdAt = System.currentTimeMillis(),
                    streaming = true,
                )
                state.copy(chat = chat.copy(messages = chat.messages + entry))
            }
        }
    }

    private fun upsertTool(
        messageId: String,
        toolId: String,
        name: String? = null,
        status: String? = null,
        input: String? = null,
        output: String? = null,
        error: String? = null,
    ) {
        ensureAssistant(messageId)
        _state.update { state ->
            val chat = state.chat ?: return@update state
            val messages = chat.messages.map { entry ->
                if (entry is ChatEntry.Assistant && entry.id == messageId) {
                    val tools = entry.tools.toMutableList()
                    val index = tools.indexOfFirst { it.id == toolId }
                    if (index >= 0) {
                        val tool = tools[index]
                        tools[index] = tool.copy(
                            name = name ?: tool.name,
                            status = status ?: tool.status,
                            input = input ?: tool.input,
                            output = output ?: tool.output,
                            error = error ?: tool.error,
                        )
                    } else {
                        tools += ToolPart(
                            id = toolId,
                            name = name ?: "tool",
                            status = status ?: "running",
                            input = input.orEmpty(),
                            output = output.orEmpty(),
                            error = error,
                        )
                    }
                    entry.copy(tools = tools, streaming = true)
                } else {
                    entry
                }
            }
            state.copy(chat = chat.copy(messages = messages))
        }
    }

    private fun toolOutputText(data: JsonObject): String {
        val content = data["content"]?.jsonArray ?: return ""
        val first = content.firstOrNull()?.jsonObject ?: return ""
        return first["text"]?.jsonPrimitive?.contentOrNull ?: first.toString().take(2000)
    }

    private fun scheduleListReload(projectId: String) {
        if (listReloadJob?.isActive == true) return
        listReloadJob = scope.launch {
            delay(300)
            loadSessions(projectId)
            loadHome()
        }
    }

    private fun scheduleReload(client: RemoteApi, projectId: String, sessionId: String) {
        reloadPending = true
        reloadProjectId = projectId
        reloadSessionId = sessionId
        if (reloadJob?.isActive == true) return
        reloadJob = scope.launch {
            while (reloadPending) {
                reloadPending = false
                // 1s floor: a 250ms cadence during streaming burned the
                // device request budget (3 requests per refresh).
                delay(1000)
                val pid = reloadProjectId ?: continue
                val sid = reloadSessionId ?: continue
                if (_state.value.chat?.sessionId != sid) continue
                runCatching { refreshSession(client, pid, sid) }
            }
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
            val known = chat.messages.filterIsInstance<ChatEntry.Assistant>().map { it.id }.toSet()
            val messages = chat.messages.map { entry ->
                if (entry is ChatEntry.Assistant && pending.containsKey(entry.id)) {
                    entry.copy(text = entry.text + pending.getValue(entry.id), streaming = true)
                } else entry
            }
            val missing = pending.entries.filter { it.key !in known }.map { (id, text) ->
                ChatEntry.Assistant(
                    id = id,
                    createdAt = System.currentTimeMillis(),
                    text = text,
                    streaming = true,
                )
            }
            state.copy(chat = chat.copy(messages = messages + missing))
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
        val formSession = form.sessionId.ifBlank { chat.sessionId }
        return runCatching {
            client.replyForm(chat.projectId, formSession, form.id, answer)
            _state.update { state ->
                val current = state.chat ?: return@update state
                state.copy(chat = current.copy(forms = current.forms.filterNot { f -> f.id == form.id }))
            }
            appendActivity(ActivityItem.Kind.Approval, "Question answered", form.title, chat.projectId, formSession)
        }.onFailure { error -> _state.update { it.copy(chat = it.chat?.copy(error = error.message)) } }.isSuccess
    }

    suspend fun cancelForm(form: QuestionForm, message: String? = null): Boolean {
        val client = api ?: return false
        val chat = _state.value.chat ?: return false
        val formSession = form.sessionId.ifBlank { chat.sessionId }
        return runCatching {
            client.cancelForm(chat.projectId, formSession, form.id, message)
            _state.update { state ->
                val current = state.chat ?: return@update state
                state.copy(chat = current.copy(forms = current.forms.filterNot { f -> f.id == form.id }))
            }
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
        store.saveDraft(chat.sessionId, "", _state.value.connection?.id)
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
            store.saveDraft(chat.sessionId, trimmed, _state.value.connection?.id)
            appendActivity(ActivityItem.Kind.Error, "Prompt not confirmed", error.message, chat.projectId, chat.sessionId)
            false
        }
    }

    fun saveDraft(text: String) {
        val chat = _state.value.chat ?: return
        _state.update { it.copy(chat = it.chat?.copy(draft = text)) }
        store.saveDraft(chat.sessionId, text, _state.value.connection?.id)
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
        // Approvals can be answered from the home screen or a notification,
        // where no chat is open; the approval itself carries both ids.
        val projectId = approval.projectId
            ?: _state.value.chat?.takeIf { it.sessionId == approval.sessionId }?.projectId
        if (projectId.isNullOrBlank() || approval.sessionId.isBlank()) {
            _state.update { it.copy(error = "Cannot reply: approval is missing its session.") }
            return
        }
        runCatching { client.replyApproval(projectId, approval.sessionId, approval.id, decision, decision == "always") }
            .onSuccess {
                forgetApproval(approval.id)
                _state.update { state ->
                    state.copy(
                        chat = state.chat?.copy(approvals = state.chat.approvals.filterNot { item -> item.id == approval.id }),
                        attention = state.attention.filterNot { item -> item.id == approval.id },
                    )
                }
                notifications.cancelApproval(approval.id)
                appendActivity(ActivityItem.Kind.Approval, "Approval $decision", approval.action, projectId, approval.sessionId)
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

    suspend fun worktrees(projectId: String): List<String> =
        runCatching { api?.worktrees(projectId) }.getOrNull() ?: emptyList()

    suspend fun refreshChat() {
        val client = api ?: return
        val chat = _state.value.chat ?: return
        refreshSession(client, chat.projectId, chat.sessionId)
    }

    suspend fun files(projectId: String, path: String): List<FileEntryDto> =
        runCatching { api?.files(projectId, path) }.getOrNull() ?: emptyList()

    suspend fun file(projectId: String, path: String): FileContentDto? =
        api?.file(projectId, path)

    suspend fun hostRoots(projectId: String): HostRootsDto =
        api?.hostRoots(projectId) ?: HostRootsDto()

    suspend fun hostFiles(projectId: String, path: String): List<FileEntryDto> =
        runCatching { api?.hostFiles(projectId, path) }.getOrNull() ?: emptyList()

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
        pairingGeneration++
        _state.update { it.copy(pairing = null) }
    }

    suspend fun pair(
        payload: PairingPayload,
        deviceName: String,
        onStage: (PairingStage) -> Unit = {},
    ): SavedConnection {
        onStage(PairingStage.Preparing)
        _state.update { it.copy(pairing = PairingStage.Preparing) }
        val validatedUrl = RemoteApi.validateBaseUrl(payload.serverUrl)
        if (RemoteApi.isLoopback(validatedUrl.host)) {
            throw RemoteApiException(
                "This pairing code points to ${validatedUrl.host} — this phone, not your computer. " +
                    "Generate a new pairing code on the computer and scan it again.",
                code = "pairing",
            )
        }
        val baseUrl = validatedUrl.toString().trimEnd('/')
        val generation = ++pairingGeneration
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
            if (payload.fingerprint.isNotBlank() && pair.server.fingerprint != payload.fingerprint) {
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
                currentCoroutineContext().ensureActive()
                if (generation != pairingGeneration) throw CancellationException("Pairing cancelled")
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
            // Cancelling the pairing screen must never save a connection if the
            // host approval arrives after the user backed out.
            currentCoroutineContext().ensureActive()
            if (generation != pairingGeneration) throw CancellationException("Pairing cancelled")
            val device = approved.device ?: throw RemoteApiException("Approved pairing did not return a device", code = "pairing")
            onStage(PairingStage.Verifying)
            _state.update { it.copy(pairing = PairingStage.Verifying) }
            verifyServerProof(
                pair = pair,
                code = payload.code,
                deviceId = device.id,
                devicePublicKey = signer.publicKeyBase64,
                serverPublicKey = payload.serverPublicKey.ifBlank { pair.server.publicKey },
                // Manual entry without a QR fingerprint is trust-on-first-use:
                // pin the fingerprint returned with the verified proof.
                expectedFingerprint = payload.fingerprint.ifBlank { pair.server.fingerprint },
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
            currentCoroutineContext().ensureActive()
            if (generation != pairingGeneration) throw CancellationException("Pairing cancelled")
            store.saveConnection(connection)
            onStage(PairingStage.Connected)
            _state.update { it.copy(pairing = PairingStage.Connected) }
            disconnect()
            _state.update { it.copy(connection = connection, pairing = PairingStage.Connected) }
            connect()
            return connection
        } catch (cancelled: CancellationException) {
            keyStore.delete(connectionId)
            if (generation == pairingGeneration) _state.update { it.copy(pairing = null) }
            throw cancelled
        } catch (error: Exception) {
            keyStore.delete(connectionId)
            if (generation == pairingGeneration) {
                onStage(PairingStage.Failed(error.message ?: "Pairing failed"))
                _state.update { it.copy(pairing = PairingStage.Failed(error.message ?: "Pairing failed")) }
            }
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
