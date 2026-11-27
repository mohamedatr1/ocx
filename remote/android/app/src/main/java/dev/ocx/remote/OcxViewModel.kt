package dev.ocx.remote

import android.app.Application
import android.os.Build
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.ocx.remote.data.AppState
import dev.ocx.remote.data.ChatState
import dev.ocx.remote.data.NotificationPreferences
import dev.ocx.remote.data.PairingPayload
import dev.ocx.remote.data.PairingStage
import dev.ocx.remote.data.QuestionForm
import dev.ocx.remote.data.RemoteRepository
import dev.ocx.remote.data.SavedConnection
import dev.ocx.remote.data.SecureStore
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

class OcxViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as OcxRemoteApp).container
    private val repository: RemoteRepository = container.repository
    private val store: SecureStore = container.store

    val state: StateFlow<AppState> = repository.state
    val connections: StateFlow<List<SavedConnection>> = store.connectionList
    val activeId: StateFlow<String?> = store.activeId
    val darkTheme: StateFlow<Boolean> = store.darkTheme
    val notifications: StateFlow<NotificationPreferences> = store.notifications

    init {
        viewModelScope.launch { repository.connect() }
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

    fun refreshHome() {
        viewModelScope.launch { repository.refreshHome() }
    }

    fun loadSessions(projectId: String, search: String? = null) {
        viewModelScope.launch { repository.loadSessions(projectId, search) }
    }

    fun createSession(projectId: String, title: String?, agent: String?, model: dev.ocx.remote.data.ModelRefDto?, onCreated: (String) -> Unit) {
        viewModelScope.launch {
            repository.createSession(projectId, title, agent, model)?.let { onCreated(it.id) }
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
    suspend fun gitStatus(projectId: String) = repository.gitStatus(projectId)
    suspend fun gitDiff(projectId: String, mode: String = "working") = repository.gitDiff(projectId, mode)
    suspend fun sessionDiff(projectId: String, sessionId: String) = repository.sessionDiff(projectId, sessionId)

    fun setDark(dark: Boolean) = store.setDark(dark)
    fun setNotifications(preferences: NotificationPreferences) = store.setNotifications(preferences)
    fun draft(sessionId: String): String = store.draft(sessionId)
}
