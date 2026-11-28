package dev.ocx.remote

import android.app.Application
import android.os.Build
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.ocx.remote.data.AppState
import dev.ocx.remote.data.AppVisibility
import dev.ocx.remote.data.ChatState
import dev.ocx.remote.data.NotificationPreferences
import dev.ocx.remote.data.PairingPayload
import dev.ocx.remote.data.PairingStage
import dev.ocx.remote.data.QuestionForm
import dev.ocx.remote.data.RemoteRepository
import dev.ocx.remote.data.SavedConnection
import dev.ocx.remote.data.SecureStore
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

class OcxViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as OcxRemoteApp).container
    private val repository: RemoteRepository = container.repository
    private val store: SecureStore = container.store

    val state: StateFlow<AppState> = repository.state
    val connections: StateFlow<List<SavedConnection>> = store.connectionList
    val activeId: StateFlow<String?> = store.activeId
    val notifications: StateFlow<NotificationPreferences> = store.notifications
    val voiceLanguage: StateFlow<String> = store.voiceLanguageCode

    init {
        viewModelScope.launch { repository.connect() }
        // Keep the console recoverable across host sleep, tunnel churn and phone
        // network handoff. The daemon owns execution; this loop only reattaches.
        viewModelScope.launch {
            while (true) {
                delay(if (state.value.status == dev.ocx.remote.data.ConnectionStatus.Online) 30_000 else 8_000)
                val current = state.value
                if (
                    AppVisibility.foreground &&
                    current.connection != null &&
                    current.status != dev.ocx.remote.data.ConnectionStatus.Online &&
                    current.status != dev.ocx.remote.data.ConnectionStatus.Connecting
                ) {
                    repository.connect()
                }
            }
        }
    }

    fun connect() {
        viewModelScope.launch { repository.connect() }
    }

    fun activate(id: String) {
        repository.activate(id)
    }

    fun removeConnection(id: String) {
        repository.removeConnection(id)
    }

    fun refreshHome(force: Boolean = false) {
        viewModelScope.launch { repository.refreshHome(force) }
    }

    fun loadSessions(projectId: String, search: String? = null) {
        viewModelScope.launch { repository.loadSessions(projectId, search) }
    }

    fun createSession(
        projectId: String,
        title: String?,
        agent: String?,
        model: dev.ocx.remote.data.ModelRefDto?,
        onCreated: (String) -> Unit,
        onFailed: (String) -> Unit = {},
    ) {
        viewModelScope.launch {
            val session = repository.createSession(projectId, title, agent, model)
            if (session != null) onCreated(session.id)
            else onFailed(state.value.error ?: "Could not create a session on the host.")
        }
    }

    fun createSessionInDirectory(
        projectId: String,
        directory: String,
        title: String?,
        onCreated: (dev.ocx.remote.data.SessionDto) -> Unit,
        onFailed: (String) -> Unit = {},
    ) {
        viewModelScope.launch {
            val session = repository.createSession(projectId, title, null, null, directory)
            if (session != null) onCreated(session)
            else onFailed(state.value.error ?: "Could not create a session in this folder.")
        }
    }

    suspend fun worktrees(projectId: String): List<String> = repository.worktrees(projectId)

    fun refreshChat() {
        viewModelScope.launch { repository.refreshChat() }
    }

    fun openSession(projectId: String, sessionId: String) {
        viewModelScope.launch { repository.openSession(projectId, sessionId) }
    }

    fun sendPrompt(text: String, delivery: String = "steer", onResult: (Boolean) -> Unit = {}) {
        viewModelScope.launch { onResult(repository.sendPrompt(text, delivery)) }
    }

    fun runCommand(name: String, text: String = "", onResult: (Boolean) -> Unit = {}) {
        viewModelScope.launch { onResult(repository.runCommand(name, text)) }
    }

    fun replyForm(form: QuestionForm, answer: kotlinx.serialization.json.JsonObject) {
        viewModelScope.launch { repository.replyForm(form, answer) }
    }

    fun cancelForm(form: QuestionForm, message: String? = null) {
        viewModelScope.launch { repository.cancelForm(form, message) }
    }

    fun saveDraft(text: String) = repository.saveDraft(text)

    fun stop() {
        viewModelScope.launch { repository.stop() }
    }

    fun reply(approval: dev.ocx.remote.data.Approval, decision: String) {
        viewModelScope.launch { repository.replyApproval(approval, decision) }
    }

    fun switchAgent(agent: String) {
        viewModelScope.launch { repository.switchAgent(agent) }
    }

    fun switchModel(model: dev.ocx.remote.data.ModelRefDto) {
        viewModelScope.launch { repository.switchModel(model) }
    }

    fun pair(payload: PairingPayload, onDone: (Result<SavedConnection>) -> Unit = {}) {
        viewModelScope.launch {
            runCatching {
                repository.pair(payload, Build.MODEL)
            }.onSuccess { onDone(Result.success(it)) }.onFailure { onDone(Result.failure(it)) }
        }
    }

    fun resetPairing() = repository.resetPairing()

    suspend fun files(projectId: String, path: String) = repository.files(projectId, path)
    suspend fun file(projectId: String, path: String) = repository.file(projectId, path)
    suspend fun hostRoots(projectId: String) = repository.hostRoots(projectId)
    suspend fun hostFiles(projectId: String, path: String) = repository.hostFiles(projectId, path)
    suspend fun hostFile(projectId: String, path: String) = repository.hostFile(projectId, path)
    suspend fun createHostFolder(projectId: String, parent: String, name: String) = repository.createHostFolder(projectId, parent, name)
    suspend fun gitStatus(projectId: String) = repository.gitStatus(projectId)
    suspend fun gitDiff(projectId: String, mode: String = "working") = repository.gitDiff(projectId, mode)
    suspend fun sessionDiff(projectId: String, sessionId: String) = repository.sessionDiff(projectId, sessionId)

    fun setNotifications(preferences: NotificationPreferences) = store.setNotifications(preferences)
    fun setVoiceLanguage(code: String) = store.setVoiceLanguage(code)
    fun draft(sessionId: String): String = store.draft(sessionId)
}
