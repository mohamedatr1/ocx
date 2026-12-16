package dev.ocx.remote.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.RateReview
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Difference
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Clear
import androidx.compose.material.icons.rounded.QuestionAnswer
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material.icons.rounded.Translate
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.Approval
import dev.ocx.remote.data.ChatEntry
import dev.ocx.remote.data.ChatState
import dev.ocx.remote.data.ConnectionStatus
import dev.ocx.remote.data.DeliveryState
import dev.ocx.remote.data.ModelOption
import dev.ocx.remote.data.ModelRefDto
import dev.ocx.remote.data.QuestionForm
import dev.ocx.remote.data.FormField
import dev.ocx.remote.data.FormOption
import dev.ocx.remote.data.formFieldActive
import dev.ocx.remote.data.ToolPart
import dev.ocx.remote.ui.components.CodeBlock
import dev.ocx.remote.ui.components.ErrorStrip
import dev.ocx.remote.ui.components.HairlineRule
import dev.ocx.remote.ui.components.MarkdownText
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalField
import dev.ocx.remote.ui.components.TerminalSearchField
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxMono
import dev.ocx.remote.ui.theme.OcxSuccess
import dev.ocx.remote.ui.theme.OcxWarning
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun ChatScreen(
    viewModel: OcxViewModel,
    projectId: String,
    sessionId: String,
    onBack: () -> Unit,
    onFiles: () -> Unit,
    onDiff: () -> Unit,
    onSessions: () -> Unit,
    onProjects: () -> Unit,
    onNewSession: () -> Unit,
    onPair: () -> Unit,
    onOpenChildSession: (String) -> Unit = {},
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val voiceLanguage by viewModel.voiceLanguage.collectAsStateWithLifecycle()
    val chat = state.chat?.takeIf { it.sessionId == sessionId }
    LaunchedEffect(projectId, sessionId) { viewModel.openSession(projectId, sessionId) }
    ChatContent(
        chat = chat,
        status = state.status,
        projectName = state.projects.firstOrNull { it.id == projectId }?.displayName ?: projectId.take(8),
        sessionId = sessionId,
        onBack = onBack,
        onFiles = onFiles,
        onDiff = onDiff,
        onSessions = onSessions,
        onProjects = onProjects,
        onNewSession = onNewSession,
        onPair = onPair,
        onOpenChildSession = onOpenChildSession,
        onRefresh = { viewModel.refreshChat() },
        onReconnect = { viewModel.connect() },
        onDraft = { viewModel.saveDraft(it) },
        onSend = { viewModel.sendPrompt(it) },
        onStop = { viewModel.stop() },
        onReply = { approval, decision -> viewModel.reply(approval, decision) },
        onAgent = { viewModel.switchAgent(it) },
        onModel = { viewModel.switchModel(it) },
        onRunCommand = { name, text, result -> viewModel.runCommand(name, text, result) },
        onLoadEarlier = { done -> viewModel.loadEarlier(done) },
        onReplyForm = { form, answer -> viewModel.replyForm(form, answer) },
        onCancelForm = { form -> viewModel.cancelForm(form) },
        voiceLanguage = voiceLanguage,
        onVoiceLanguage = { viewModel.setVoiceLanguage(it) },
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatContent(
    chat: ChatState?,
    status: ConnectionStatus,
    projectName: String,
    sessionId: String,
    onBack: () -> Unit,
    onFiles: () -> Unit,
    onDiff: () -> Unit,
    onSessions: () -> Unit = {},
    onProjects: () -> Unit = {},
    onNewSession: () -> Unit = {},
    onPair: () -> Unit = {},
    onOpenChildSession: (String) -> Unit = {},
    onRefresh: () -> Unit,
    onReconnect: () -> Unit,
    onDraft: (String) -> Unit,
    onSend: (String) -> Unit,
    onStop: () -> Unit,
    onReply: (Approval, String) -> Unit,
    onAgent: (String) -> Unit,
    onModel: (ModelRefDto) -> Unit,
    onRunCommand: (String, String, (Boolean) -> Unit) -> Unit = { _, _, _ -> },
    onLoadEarlier: ((Int) -> Unit) -> Unit = {},
    onReplyForm: (QuestionForm, JsonObject) -> Unit = { _, _ -> },
    onCancelForm: (QuestionForm) -> Unit = {},
    voiceLanguage: String = "",
    onVoiceLanguage: (String) -> Unit = {},
) {
    var selectionSheet by remember { mutableStateOf(SelectionSheet.None) }
    var helpVisible by remember { mutableStateOf(false) }
    var statusVisible by remember { mutableStateOf(false) }
    var unknownCommand by remember { mutableStateOf<String?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val context = LocalContext.current
    val voiceLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull().orEmpty()
            if (spoken.isNotBlank()) onDraft((chat?.draft.orEmpty() + " " + spoken).trim())
        }
    }
    val openRecognizer: () -> Unit = voice@{
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak a prompt for OCX")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            if (voiceLanguage.isNotBlank()) {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, voiceLanguage)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, voiceLanguage)
            }
        }
        if (intent.resolveActivity(context.packageManager) == null) {
            notice = "No speech recognizer is installed. Enable Google speech services or type the prompt."
            return@voice
        }
        runCatching { voiceLauncher.launch(intent) }.onFailure {
            notice = "Voice input failed to open: ${it.message ?: "speech recognizer unavailable"}."
        }
    }
    val voicePermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) openRecognizer() else notice = "Microphone permission is required for voice input."
    }
    val launchVoice: () -> Unit = {
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            openRecognizer()
        } else {
            voicePermission.launch(Manifest.permission.RECORD_AUDIO)
        }
    }
    fun submitText(raw: String) {
        val text = raw.trim()
        if (!text.startsWith("/")) {
            onSend(text)
            return
        }
        val name = text.substringAfter('/').substringBefore(' ').lowercase()
        val args = text.substringAfter(' ', "").trim()
        if (name in setOf("help", "status", "files", "diff", "model", "models", "agent", "agents", "sessions", "projects", "new", "pair", "stop", "voice", "mic", "questions", "clear")) onDraft("")
        when (name) {
            "help" -> helpVisible = true
            "status" -> statusVisible = true
            "files" -> onFiles()
            "diff" -> onDiff()
            "model", "models" -> selectionSheet = SelectionSheet.Model
            "agent", "agents" -> selectionSheet = SelectionSheet.Agent
            "sessions" -> onSessions()
            "projects" -> onProjects()
            "new" -> onNewSession()
            "pair" -> onPair()
            "stop" -> onStop()
            "voice", "mic" -> launchVoice()
            "questions" -> notice = if (chat?.forms.isNullOrEmpty()) "No pending host questions." else "${chat?.forms?.size} host question(s) are waiting in the transcript."
            "clear" -> onDraft("")
            else -> {
                val server = chat?.commands?.firstOrNull { it.name.equals(name, true) }
                if (server != null) {
                    onDraft("")
                    onRunCommand(server.name, args) { ok -> if (!ok) unknownCommand = "Command /${server.name} failed." }
                } else unknownCommand = "/$name is not a remote command."
            }
        }
    }
    val nearBottom by remember {
        derivedStateOf {
            val last = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            last >= listState.layoutInfo.totalItemsCount - 3
        }
    }
    val lastText = chat?.messages?.lastOrNull()?.let {
        when (it) {
            is ChatEntry.Assistant -> it.text.length + it.tools.size
            is ChatEntry.User -> it.text.length
            else -> 0
        }
    } ?: 0
    LaunchedEffect(chat?.messages?.size, lastText) {
        if (nearBottom && (chat?.messages?.isNotEmpty() == true)) {
            val total = listState.layoutInfo.totalItemsCount
            if (total > 0) listState.scrollToItem(total - 1, Int.MAX_VALUE)
        }
    }
    // Open a session at its latest message, not the top of the transcript.
    var positionedFor by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(chat?.sessionId, chat?.messages?.isNotEmpty()) {
        val sessionId = chat?.sessionId ?: return@LaunchedEffect
        if (positionedFor == sessionId || chat?.messages.isNullOrEmpty()) return@LaunchedEffect
        repeat(12) {
            val total = listState.layoutInfo.totalItemsCount
            if (total > 0) {
                listState.scrollToItem(total - 1, Int.MAX_VALUE)
                positionedFor = sessionId
                return@LaunchedEffect
            }
            delay(60)
        }
        positionedFor = sessionId
    }

    val currentChat by rememberUpdatedState(chat)
    LaunchedEffect(listState, chat?.sessionId) {
        snapshotFlow { listState.firstVisibleItemIndex }
            .collect { index ->
                val snapshot = currentChat ?: return@collect
                if (
                    index == 0 &&
                    positionedFor == snapshot.sessionId &&
                    snapshot.earlierCursor != null &&
                    !snapshot.loadingEarlier &&
                    snapshot.messages.isNotEmpty()
                ) {
                    onLoadEarlier { added ->
                        if (added > 0) {
                            coroutineScope.launch { listState.scrollToItem(added) }
                        }
                    }
                }
            }
    }

    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().height(60.dp).padding(start = 4.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = MaterialTheme.colorScheme.onBackground, modifier = Modifier.size(20.dp))
            }
            Column(Modifier.weight(1f)) {
                Text(
                    chat?.session?.displayTitle ?: "Session",
                    style = MaterialTheme.typography.titleLarge,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                val usageLabel = chat?.session?.tokens?.takeIf { it.total > 0 }?.let { "  ·  ${compactTokens(it.total)} tok" } ?: ""
                Text(
                    "$projectName  /  ${sessionId.take(14)}$usageLabel",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            IconButton(onClick = onRefresh) {
                Icon(Icons.Rounded.Refresh, contentDescription = "Refresh", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(19.dp))
            }
            IconButton(onClick = onFiles) {
                Icon(Icons.Rounded.FolderOpen, contentDescription = "Files", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(19.dp))
            }
            IconButton(onClick = onDiff) {
                Icon(Icons.Rounded.Difference, contentDescription = "Diff", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(19.dp))
            }
        }
        HairlineRule()
        if (status != ConnectionStatus.Online) {
            ConnectionBanner(status, onRetry = onReconnect)
        }
        if (chat?.running == true || chat?.stopping == true || chat?.session?.isBusy == true) {
            Row(
                Modifier.fillMaxWidth().background(OcxError.copy(alpha = 0.10f)).padding(horizontal = 16.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(6.dp).background(OcxError, CircleShape))
                Spacer(Modifier.width(8.dp))
                Text(
                    if (chat?.stopping == true) "Stopping agent..." else "Agent running",
                    style = MaterialTheme.typography.labelSmall,
                    color = OcxError,
                    modifier = Modifier.weight(1f),
                )
                TextButton(onClick = onStop) {
                    Icon(Icons.Rounded.Stop, null, tint = OcxError, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(if (chat?.stopping == true) "STOP AGAIN" else "STOP", style = MaterialTheme.typography.labelSmall, color = OcxError)
                }
            }
        }
        if (chat == null || chat.loading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = MaterialTheme.colorScheme.primary, strokeWidth = 1.5.dp, modifier = Modifier.size(22.dp))
            }
            return@Column
        }
        if (chat.error != null) {
            ErrorStrip(chat.error, onRetry = onRefresh)
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            if (chat.loadingEarlier) {
                item {
                    Row(
                        Modifier.fillMaxWidth().padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.Center,
                    ) {
                        CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 1.5.dp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.width(8.dp))
                        Text("Loading earlier messages", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            if (chat.messages.isEmpty() && chat.approvals.isEmpty() && chat.forms.isEmpty()) {
                item { EmptyChat(onDraft) }
            }
            items(chat.messages, key = { it.id }) { entry ->
                when (entry) {
                    is ChatEntry.User -> UserMessage(entry)
                    is ChatEntry.Assistant -> AssistantMessage(entry, onOpenChildSession)
                    is ChatEntry.System -> SystemMessage(entry.text)
                    is ChatEntry.Shell -> ToolCard(ToolPart(entry.id, "shell", entry.status, entry.command, entry.output, null))
                }
            }
            if (chat.approvals.isNotEmpty()) {
                item {
                    Spacer(Modifier.height(12.dp))
                    Text("Permission requests", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onBackground)
                    Spacer(Modifier.height(4.dp))
                    HairlineRule()
                }
                items(chat.approvals, key = { it.id }) { approval ->
                    ApprovalCard(approval, onDecision = { decision -> onReply(approval, decision) })
                }
            }
            if (chat.forms.isNotEmpty()) {
                item {
                    Spacer(Modifier.height(12.dp))
                    Text("Questions", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onBackground)
                    Spacer(Modifier.height(4.dp))
                    HairlineRule()
                }
                items(chat.forms, key = { it.id }) { form ->
                    QuestionCard(form, onSubmit = { answer -> onReplyForm(form, answer) }, onCancel = { onCancelForm(form) })
                }
            }
        }
        if (!nearBottom && chat.messages.isNotEmpty()) {
            SmallFloatingActionButton(
                onClick = {
                    coroutineScope.launch {
                        val total = listState.layoutInfo.totalItemsCount
                        if (total > 0) listState.animateScrollToItem(total - 1, Int.MAX_VALUE)
                    }
                },
                modifier = Modifier.align(Alignment.BottomEnd).padding(end = 16.dp, bottom = 14.dp),
                containerColor = MaterialTheme.colorScheme.surfaceVariant,
                contentColor = MaterialTheme.colorScheme.onSurface,
            ) {
                Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Scroll to latest")
            }
        }
        }
        val commandQuery = chat.draft.takeIf { it.startsWith("/") && !it.contains(" ") }?.drop(1)?.lowercase()
        if (commandQuery != null) {
            val matches = (localCommands.filter { it.name.startsWith(commandQuery) } + chat.commands
                .filter { it.name.lowercase().startsWith(commandQuery) }
                .map { LocalCommand(it.name, it.description ?: "Engine command", commandIcon(it.name)) })
                .distinctBy { it.name.lowercase() }
            if (matches.isNotEmpty()) {
                CommandSuggestions(matches) { command ->
                    if (chat.commands.any { it.name.equals(command.name, true) }) onDraft("/${command.name} ")
                    else submitText("/${command.name}")
                }
            }
        }
        HairlineRule()
        Composer(
            chat = chat,
            onDraft = onDraft,
            onSend = ::submitText,
            onStop = onStop,
            onPickAgent = { selectionSheet = SelectionSheet.Agent },
            onPickModel = { selectionSheet = SelectionSheet.Model },
            onVoice = launchVoice,
            voiceLanguage = voiceLanguage,
            onVoiceLanguage = onVoiceLanguage,
        )
    }
    if (selectionSheet != SelectionSheet.None) {
        ModalBottomSheet(
            onDismissRequest = { selectionSheet = SelectionSheet.None },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
            dragHandle = null,
        ) {
            chat?.let { current ->
                ModelAgentSheet(
                    chat = current,
                    mode = selectionSheet,
                    onAgent = { onAgent(it); selectionSheet = SelectionSheet.None },
                    onModel = { onModel(it.ref); selectionSheet = SelectionSheet.None },
                )
            }
        }
    }
    if (helpVisible) {
        AlertDialog(
            onDismissRequest = { helpVisible = false },
            title = { Text("Remote commands") },
            text = {
                Text(
                    localCommands.joinToString("\n") { "/${it.name.padEnd(12)} ${it.description}" } +
                        if (chat?.commands.isNullOrEmpty() == false) {
                            "\n\n${chat.commands.size} HOST COMMANDS\nType / and search the command palette. Every registered engine command can run here."
                        } else "",
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = { TextButton(onClick = { helpVisible = false }) { Text("Close") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
    if (statusVisible) {
        val active = chat
        AlertDialog(
            onDismissRequest = { statusVisible = false },
            title = { Text("Session status") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    Text(if (status == ConnectionStatus.Online) "Connected to host" else "Connection: ${status.name}", color = if (status == ConnectionStatus.Online) OcxSuccess else OcxWarning)
                    Text("Project  ${projectName}")
                    Text("Session  ${active?.session?.displayTitle ?: sessionId.take(18)}")
                    Text("Agent  ${active?.selectedAgent ?: "default"}")
                    Text("Model  ${active?.selectedModel?.label ?: "host default"}")
                    Text("Messages  ${active?.messages?.size ?: 0} · approvals ${active?.approvals?.size ?: 0} · questions ${active?.forms?.size ?: 0}")
                    Text("Host commands  ${active?.commands?.size ?: 0}")
                    val tokens = active?.session?.tokens
                    if (tokens != null) {
                        Text("Tokens  in ${compactTokens(tokens.input)} · out ${compactTokens(tokens.output)} · reason ${compactTokens(tokens.reasoning)}")
                        Text("Cache  read ${compactTokens(tokens.cache.read)} · write ${compactTokens(tokens.cache.write)} · total ${compactTokens(tokens.total)}")
                    }
                    active?.session?.cost?.let { Text("Session cost  ${usd(it)}") }
                }
            },
            confirmButton = { TextButton(onClick = { statusVisible = false }) { Text("Close") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
    if (unknownCommand != null) {
        AlertDialog(
            onDismissRequest = { unknownCommand = null },
            title = { Text("Unknown command") },
            text = { Text(unknownCommand!!) },
            confirmButton = { TextButton(onClick = { unknownCommand = null }) { Text("Close") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
    if (notice != null) {
        AlertDialog(
            onDismissRequest = { notice = null },
            title = { Text("Notice") },
            text = { Text(notice!!) },
            confirmButton = { TextButton(onClick = { notice = null }) { Text("Close") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
}

private fun compactTokens(value: Long): String = when {
    value >= 1_000_000 -> String.format(Locale.US, "%.2fM", value / 1_000_000.0)
    value >= 1_000 -> String.format(Locale.US, "%.1fk", value / 1_000.0)
    else -> value.toString()
}

private fun usd(value: Double): String = String.format(Locale.US, "$%.4f", value)

private data class PromptTemplate(
    val title: String,
    val detail: String,
    val prompt: String,
    val icon: androidx.compose.ui.graphics.vector.ImageVector,
)

private val promptTemplates = listOf(
    PromptTemplate(
        "Explain code",
        "Architecture and entry points",
        "Explain the architecture of this project, the main entry points, and how the pieces fit together.",
        Icons.Rounded.Code,
    ),
    PromptTemplate(
        "Review changes",
        "Bugs, security, regressions",
        "Review my current changes for bugs, security issues, and regressions. Cite the exact files and lines.",
        Icons.Rounded.RateReview,
    ),
    PromptTemplate(
        "Fix tests",
        "Reproduce and repair",
        "Run the test suite, identify the failing tests, and fix the root cause without weakening the assertions.",
        Icons.Rounded.BugReport,
    ),
    PromptTemplate(
        "Plan a feature",
        "Scope and implementation",
        "Plan the next feature implementation. List the files to change, the risks, and a verification plan before editing.",
        Icons.Rounded.Lightbulb,
    ),
)

@Composable
private fun EmptyChat(onDraft: (String) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(top = 34.dp, bottom = 20.dp)) {
        Text("Start a conversation", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(6.dp))
        Text(
            "Send a prompt to the host or start with a template.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(22.dp))
        promptTemplates.chunked(2).forEachIndexed { rowIndex, row ->
            if (rowIndex > 0) Spacer(Modifier.height(10.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { template ->
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(10.dp))
                            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.surface)
                            .clickable { onDraft(template.prompt) }
                            .padding(13.dp),
                    ) {
                        Box(
                            Modifier.size(30.dp).clip(RoundedCornerShape(7.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(template.icon, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
                        }
                        Spacer(Modifier.height(11.dp))
                        Text(template.title, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(3.dp))
                        Text(template.detail, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun ConnectionBanner(status: ConnectionStatus, onRetry: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(OcxWarning.copy(alpha = 0.08f)).padding(horizontal = 16.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(6.dp).background(OcxWarning, CircleShape))
        Spacer(Modifier.width(8.dp))
        Text(
            when (status) {
                ConnectionStatus.Connecting -> "Reconnecting to host"
                ConnectionStatus.Degraded -> "Live stream interrupted · requesting snapshot"
                else -> "Host unreachable"
            },
            style = MaterialTheme.typography.labelSmall,
            color = OcxWarning,
            modifier = Modifier.weight(1f),
        )
        Text("Retry", Modifier.clip(RoundedCornerShape(6.dp)).clickable(onClick = onRetry).padding(horizontal = 7.dp, vertical = 4.dp), style = MaterialTheme.typography.labelSmall, color = OcxWarning)
    }
}

@Composable
private fun UserMessage(entry: ChatEntry.User) {
    Row(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 8.dp), horizontalArrangement = Arrangement.End) {
        Column(
            Modifier.widthIn(max = 330.dp).clip(RoundedCornerShape(20.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant)
                .padding(horizontal = 13.dp, vertical = 11.dp),
        ) {
            Text(entry.text, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onBackground)
            Spacer(Modifier.height(6.dp))
            val (label, color) = when (entry.delivery) {
                DeliveryState.Sending -> "Sending" to MaterialTheme.colorScheme.onSurfaceVariant
                DeliveryState.Accepted -> "Accepted" to OcxSuccess
                DeliveryState.Running -> "Running" to OcxWarning
                DeliveryState.Completed -> "Completed" to OcxSuccess
                DeliveryState.Failed -> "Not accepted" to OcxError
                DeliveryState.Unknown -> "Unconfirmed · check session" to OcxError
                DeliveryState.Draft -> "Draft" to MaterialTheme.colorScheme.onSurfaceVariant
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(label, style = MaterialTheme.typography.labelSmall, color = color)
                Spacer(Modifier.weight(1f))
                Text(
                    if (entry.createdAt > 0) Instant.ofEpochMilli(entry.createdAt).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("HH:mm")) else "",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun AssistantMessage(entry: ChatEntry.Assistant, onOpenChildSession: (String) -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 10.dp)) {
        Box(
            Modifier.size(30.dp).clip(RoundedCornerShape(10.dp))
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp))
                .background(MaterialTheme.colorScheme.surfaceContainerLow),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Rounded.Terminal, null, tint = MaterialTheme.colorScheme.onBackground, modifier = Modifier.size(14.dp))
        }
        Spacer(Modifier.width(11.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(entry.agent ?: "assistant", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onBackground)
                entry.model?.let {
                    Text("  $it", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                if (entry.streaming) {
                    Spacer(Modifier.width(8.dp))
                    Box(Modifier.size(5.dp).background(OcxSuccess, CircleShape))
                    Spacer(Modifier.width(5.dp))
                    Text("Live", style = MaterialTheme.typography.labelSmall, color = OcxSuccess)
                }
                Spacer(Modifier.weight(1f))
                Text(
                    if (entry.createdAt > 0) Instant.ofEpochMilli(entry.createdAt).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("HH:mm")) else "",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Spacer(Modifier.height(8.dp))
            if (entry.reasoning.isNotBlank()) {
                var expanded by remember(entry.id) { mutableStateOf(false) }
                Row(
                    Modifier.clip(RoundedCornerShape(6.dp)).clickable { expanded = !expanded }.padding(vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(14.dp),
                    )
                    Spacer(Modifier.width(4.dp))
                    Text("Reasoning", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (expanded) {
                    Text(entry.reasoning, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(bottom = 8.dp))
                }
            }
            if (entry.text.isNotBlank()) MarkdownText(entry.text)
            entry.tools.forEach { tool ->
                Spacer(Modifier.height(8.dp))
                ToolCard(tool, onOpenChildSession)
            }
            entry.error?.let {
                Spacer(Modifier.height(6.dp))
                ErrorStrip(it)
            }
        }
    }
}

@Composable
private fun SystemMessage(text: String) {
    Box(Modifier.fillMaxWidth().padding(vertical = 10.dp), contentAlignment = Alignment.Center) {
        Text(
            text,
            Modifier.clip(RoundedCornerShape(999.dp)).background(MaterialTheme.colorScheme.surfaceVariant)
                .padding(horizontal = 10.dp, vertical = 4.dp),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun ToolCard(tool: ToolPart, onOpenChildSession: (String) -> Unit = {}) {
    var expanded by remember(tool.id, tool.status) { mutableStateOf(false) }
    val success = tool.status == "completed" || tool.status == "success"
    val running = tool.status == "running" || tool.status == "streaming"
    val color = when {
        success -> OcxSuccess
        running -> OcxWarning
        else -> OcxError
    }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp))
            .background(MaterialTheme.colorScheme.surface)
            .clickable { expanded = !expanded },
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(6.dp).background(color, CircleShape))
            Spacer(Modifier.width(8.dp))
            Text(
                when (tool.name) {
                    "task" -> {
                        val description = Regex("\"description\"\\s*:\\s*\"([^\"]+)\"").find(tool.input)?.groupValues?.get(1)
                        if (description.isNullOrBlank()) "Subagent" else "Subagent · $description"
                    }
                    else -> tool.name
                },
                style = MaterialTheme.typography.titleMedium,
            )
            Spacer(Modifier.width(7.dp))
            Text(tool.status, style = MaterialTheme.typography.labelSmall, color = color)
            Spacer(Modifier.weight(1f))
            if (tool.input.isNotBlank() && !expanded) {
                Text(
                    tool.input.replace(Regex("\\s+"), " ").take(34),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.widthIn(max = 130.dp),
                )
            }
            Icon(if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
        }
        tool.childSessionId?.let { childId ->
            androidx.compose.material3.TextButton(
                onClick = { onOpenChildSession(childId) },
                modifier = Modifier.padding(start = 8.dp),
            ) {
                Text("Open subagent session", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
            }
        }
        if (expanded) {
            HairlineRule()
            val output = tool.error ?: tool.output
            if (output.isNotBlank()) {
                CodeBlock(output.take(12_000), "output")
            }
            if (tool.input.isNotBlank()) {
                CodeBlock(tool.input.take(4_000), "input")
            }
        }
    }
}

@Composable
private fun ApprovalCard(approval: Approval, onDecision: (String) -> Unit) {
    var confirmAlways by remember { mutableStateOf(false) }
    var confirmOnce by remember { mutableStateOf(false) }
    Column(
        Modifier.fillMaxWidth().padding(vertical = 8.dp).clip(RoundedCornerShape(10.dp))
            .border(1.dp, OcxWarning.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
            .background(OcxWarning.copy(alpha = 0.05f))
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Warning, null, tint = OcxWarning, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(8.dp))
            Text("Permission requested", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onBackground)
        }
        Spacer(Modifier.height(5.dp))
        Text(approval.action.replace('_', ' '), style = MaterialTheme.typography.labelSmall, color = OcxWarning)
        approval.message?.let {
            Spacer(Modifier.height(4.dp))
            Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        approval.resources.take(8).forEach { resource ->
            Text(
                resource,
                style = MaterialTheme.typography.bodyMedium,
                fontFamily = OcxMono,
                fontSize = 12.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(top = 3.dp),
            )
        }
        Spacer(Modifier.height(11.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            DecisionButton("Reject", OcxError) { onDecision("reject") }
            DecisionButton("Allow once", OcxSuccess) { confirmOnce = true }
            DecisionButton("Always", MaterialTheme.colorScheme.onSurfaceVariant) { confirmAlways = true }
        }
    }
    if (confirmOnce) {
        AlertDialog(
            onDismissRequest = { confirmOnce = false },
            title = { Text("Allow this operation?") },
            text = { Text("The host executes this request once.\n\n${approval.action}\n${approval.resources.joinToString("\n")}") },
            confirmButton = { TextButton(onClick = { confirmOnce = false; onDecision("once") }) { Text("Allow once", color = OcxSuccess) } },
            dismissButton = { TextButton(onClick = { confirmOnce = false }) { Text("Cancel") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
    if (confirmAlways) {
        AlertDialog(
            onDismissRequest = { confirmAlways = false },
            title = { Text("Save this permission?") },
            text = { Text("Adds a saved permission on the host for this action and resource. Future matching requests will be allowed automatically.") },
            confirmButton = { TextButton(onClick = { confirmAlways = false; onDecision("always") }) { Text("Always allow", color = OcxWarning) } },
            dismissButton = { TextButton(onClick = { confirmAlways = false }) { Text("Cancel") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
}

@Composable
private fun DecisionButton(label: String, color: Color, onClick: () -> Unit) {
    androidx.compose.material3.OutlinedButton(
        onClick = onClick,
        shape = RoundedCornerShape(7.dp),
        border = BorderStroke(1.dp, color.copy(alpha = 0.4f)),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 11.dp, vertical = 2.dp),
        modifier = Modifier.height(32.dp),
    ) { Text(label, color = color, style = MaterialTheme.typography.labelSmall) }
}

@Composable
private fun Composer(
    chat: ChatState,
    onDraft: (String) -> Unit,
    onSend: (String) -> Unit,
    onStop: () -> Unit,
    onPickAgent: () -> Unit,
    onPickModel: () -> Unit,
    onVoice: () -> Unit,
    voiceLanguage: String,
    onVoiceLanguage: (String) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val busy = chat.running || chat.stopping || chat.session?.isBusy == true
    var languageMenu by remember { mutableStateOf(false) }
    Column(
        Modifier.fillMaxWidth().background(colors.background).navigationBarsPadding().imePadding().padding(horizontal = 12.dp, vertical = 8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.clip(RoundedCornerShape(7.dp)).clickable(onClick = onPickAgent).padding(horizontal = 5.dp, vertical = 3.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Rounded.Person, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(13.dp))
                Spacer(Modifier.width(5.dp))
                Text(chat.selectedAgent ?: "default", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text("·", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 2.dp))
            Row(
                Modifier.clip(RoundedCornerShape(7.dp)).clickable(onClick = onPickModel).padding(horizontal = 5.dp, vertical = 3.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Rounded.Tune, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(13.dp))
                Spacer(Modifier.width(5.dp))
                Text(chat.selectedModel?.label ?: "model", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.weight(1f))
            if (busy) {
                Box(Modifier.size(5.dp).background(OcxWarning, CircleShape))
                Spacer(Modifier.width(6.dp))
                Text("Running", style = MaterialTheme.typography.labelSmall, color = OcxWarning)
            }
        }
        Spacer(Modifier.height(7.dp))
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp))
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(24.dp))
                .background(colors.surfaceContainerLow)
                .padding(start = 13.dp, end = 8.dp, top = 8.dp, bottom = 7.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            Box(Modifier.weight(1f).padding(bottom = 3.dp)) {
                if (chat.draft.isEmpty()) Text("Message the host…", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyLarge)
                BasicTextField(
                    value = chat.draft,
                    onValueChange = onDraft,
                    textStyle = MaterialTheme.typography.bodyLarge.copy(color = colors.onSurface),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Default),
                    maxLines = 7,
                    cursorBrush = SolidColor(colors.onBackground),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Box {
                Row(
                    Modifier.clip(RoundedCornerShape(7.dp)).clickable { languageMenu = true }
                        .padding(horizontal = 5.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.Translate, contentDescription = "Voice language", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(languageLabel(voiceLanguage), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                DropdownMenu(
                    expanded = languageMenu,
                    onDismissRequest = { languageMenu = false },
                    containerColor = MaterialTheme.colorScheme.surface,
                    modifier = Modifier.heightIn(max = 360.dp),
                ) {
                    voiceLanguages.forEach { language ->
                        DropdownMenuItem(
                            text = {
                                Text(
                                    language.label,
                                    color = if (language.code == voiceLanguage) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            },
                            onClick = {
                                onVoiceLanguage(language.code)
                                languageMenu = false
                            },
                        )
                    }
                }
            }
            Spacer(Modifier.width(2.dp))
            IconButton(onClick = onVoice, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Rounded.Mic, contentDescription = "Voice prompt", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
            }
            Spacer(Modifier.width(2.dp))
            Box(
                Modifier.size(34.dp).clip(CircleShape)
                    .background(
                        when {
                            busy -> OcxError
                            chat.draft.isNotBlank() -> colors.onBackground
                            else -> colors.surfaceVariant
                        },
                    )
                    .clickable(enabled = busy || chat.draft.isNotBlank()) {
                        if (busy) onStop() else onSend(chat.draft)
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    if (busy) Icons.Rounded.Stop else Icons.Rounded.ArrowUpward,
                    contentDescription = if (busy) "Stop" else "Send",
                    tint = if (busy || chat.draft.isNotBlank()) colors.background else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(17.dp),
                )
            }
        }
    }
}

@Composable
internal fun ModelAgentSheet(
    chat: ChatState,
    mode: SelectionSheet,
    onAgent: (String) -> Unit,
    onModel: (ModelOption) -> Unit,
) {
    var query by remember { mutableStateOf("") }
    val needle = query.trim().lowercase()
    val agents = chat.agents.filter {
        needle.isEmpty() || it.name.lowercase().contains(needle) || it.id.lowercase().contains(needle)
    }
    val models = chat.models.filter {
        needle.isEmpty() || it.name.lowercase().contains(needle) || it.id.lowercase().contains(needle) ||
            it.providerId.lowercase().contains(needle)
    }
    val title = if (mode == SelectionSheet.Model) "Model" else "Agent"
    val count = if (mode == SelectionSheet.Model) chat.models.size else chat.agents.size
    Column(
        Modifier.fillMaxWidth().fillMaxHeight(0.9f).imePadding()
            .padding(horizontal = 18.dp).padding(top = 16.dp, bottom = 20.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(title, style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.weight(1f))
            Text("$count available", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(12.dp))
        TerminalSearchField(
            query,
            { query = it },
            if (mode == SelectionSheet.Model) "Search all models" else "Search all agents",
        )
        LazyColumn(
            Modifier.fillMaxWidth().weight(1f),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(top = 12.dp, bottom = 10.dp),
        ) {
            if (mode == SelectionSheet.Agent) {
                if (agents.isEmpty()) {
                    item { Text("No matching agents", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(vertical = 10.dp)) }
                } else {
                    items(agents, key = { "agent:${it.id}" }) { agent ->
                        OptionRow(agent.name, agent.description ?: agent.id, selected = chat.selectedAgent == agent.id) { onAgent(agent.id) }
                    }
                }
            } else {
                if (models.isEmpty()) {
                    item { Text("No matching models", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(vertical = 10.dp)) }
                } else {
                    items(models, key = { "model:${it.providerId}:${it.id}" }) { model ->
                        OptionRow(model.name, model.providerId, selected = chat.selectedModel?.id == model.id && chat.selectedModel?.providerID == model.providerId) { onModel(model) }
                    }
                }
            }
        }
    }
}

@Composable
private fun OptionRow(title: String, subtitle: String, selected: Boolean, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(subtitle, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (selected) {
            Text("ACTIVE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(5.dp))
            Icon(Icons.Rounded.Check, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(14.dp))
        }
    }
    HairlineRule()
}


internal enum class SelectionSheet { None, Agent, Model }

private data class LocalCommand(val name: String, val description: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)

private val localCommands = listOf(
    LocalCommand("help", "Show local and host commands", Icons.Rounded.HelpOutline),
    LocalCommand("status", "Session and connection status", Icons.Rounded.Info),
    LocalCommand("files", "Browse project files", Icons.Rounded.FolderOpen),
    LocalCommand("diff", "Review changes", Icons.Rounded.Difference),
    LocalCommand("model", "Switch model", Icons.Rounded.Tune),
    LocalCommand("agent", "Switch agent", Icons.Rounded.Person),
    LocalCommand("sessions", "Open session index", Icons.Rounded.History),
    LocalCommand("projects", "Open project index", Icons.Rounded.Folder),
    LocalCommand("new", "Create or open a new session", Icons.Rounded.Add),
    LocalCommand("pair", "Scan a QR code to connect another computer", Icons.Rounded.QrCodeScanner),
    LocalCommand("stop", "Interrupt the active run", Icons.Rounded.Stop),
    LocalCommand("voice", "Dictate a prompt with Android voice input", Icons.Rounded.Mic),
    LocalCommand("questions", "Show pending host questions", Icons.Rounded.QuestionAnswer),
    LocalCommand("clear", "Clear the composer", Icons.Rounded.Clear),
)

private fun commandIcon(name: String): androidx.compose.ui.graphics.vector.ImageVector = when (name.lowercase()) {
    "init", "new", "create" -> Icons.Rounded.Add
    "review", "diff" -> Icons.Rounded.RateReview
    "test", "tests" -> Icons.Rounded.BugReport
    "build", "code" -> Icons.Rounded.Code
    "plan", "explain" -> Icons.Rounded.Lightbulb
    "run", "start" -> Icons.Rounded.PlayArrow
    "help" -> Icons.Rounded.HelpOutline
    "search" -> Icons.Rounded.FolderOpen
    else -> Icons.Rounded.Terminal
}

@Composable
private fun CommandSuggestions(commands: List<LocalCommand>, onPick: (LocalCommand) -> Unit) {
    Column(
        Modifier.fillMaxWidth().heightIn(max = 286.dp).verticalScroll(rememberScrollState())
            .background(MaterialTheme.colorScheme.surface)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant)
            .padding(vertical = 6.dp),
    ) {
        Text(
            "Commands",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp),
        )
        commands.forEach { command ->
            Row(
                Modifier.fillMaxWidth().clickable { onPick(command) }.padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    Modifier.size(30.dp).clip(RoundedCornerShape(7.dp)).background(MaterialTheme.colorScheme.surfaceVariant),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(command.icon, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(15.dp))
                }
                Spacer(Modifier.width(10.dp))
                Text(
                    "/${command.name}",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground,
                    modifier = Modifier.width(112.dp),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    command.description,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun SelectionMark(selected: Boolean, multiple: Boolean = false) {
    val shape = if (multiple) RoundedCornerShape(4.dp) else CircleShape
    Box(
        Modifier.size(18.dp).clip(shape)
            .background(if (selected) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.surface)
            .border(1.dp, if (selected) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.outline, shape),
        contentAlignment = Alignment.Center,
    ) {
        if (selected) {
            Icon(Icons.Rounded.Check, null, tint = MaterialTheme.colorScheme.background, modifier = Modifier.size(12.dp))
        }
    }
}

@Composable
private fun QuestionCard(form: QuestionForm, onSubmit: (JsonObject) -> Unit, onCancel: () -> Unit) {
    var answers by remember(form.id) { mutableStateOf<Map<String, kotlinx.serialization.json.JsonElement>>(emptyMap()) }
    val activeFields = form.fields.filter { formFieldActive(it, answers) }
    val missing = activeFields.any { it.required && answers[it.key] == null }
    Column(
        Modifier.fillMaxWidth().padding(vertical = 8.dp).clip(RoundedCornerShape(10.dp))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp))
            .background(MaterialTheme.colorScheme.surface)
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                Modifier.size(28.dp).clip(RoundedCornerShape(7.dp)).background(MaterialTheme.colorScheme.surfaceVariant),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Rounded.QuestionAnswer, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(15.dp))
            }
            Spacer(Modifier.width(9.dp))
            Text("Question from host", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.weight(1f))
            Text(form.id.take(12), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, fontFamily = OcxMono)
        }
        Spacer(Modifier.height(10.dp))
        Text(form.title, style = MaterialTheme.typography.titleLarge)
        form.description?.let {
            Spacer(Modifier.height(3.dp))
            Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(12.dp))
        activeFields.forEach { field ->
            Text(
                field.title + if (field.required) " *" else "",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(bottom = 5.dp, top = 4.dp),
            )
            when (field.type) {
                "boolean" -> {
                    val selected = answers[field.key]?.jsonPrimitive?.booleanOrNull ?: false
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(7.dp)).clickable {
                            answers = answers + (field.key to JsonPrimitive(!selected))
                        }.padding(vertical = 6.dp, horizontal = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SelectionMark(selected, multiple = true)
                        Spacer(Modifier.width(9.dp))
                        Text(if (selected) "Yes" else "No", style = MaterialTheme.typography.bodyLarge)
                    }
                }
                "number", "integer" -> {
                    val current = answers[field.key]?.jsonPrimitive?.contentOrNull.orEmpty()
                    TerminalField(
                        label = "",
                        value = current,
                        onValueChange = { value ->
                            val parsed = if (field.type == "integer") value.toIntOrNull()?.let { JsonPrimitive(it) } else value.toDoubleOrNull()?.let { JsonPrimitive(it) }
                            answers = if (parsed == null) answers - field.key else answers + (field.key to parsed)
                        },
                        placeholder = field.placeholder ?: field.title,
                        keyboardType = androidx.compose.ui.text.input.KeyboardType.Number,
                    )
                    Spacer(Modifier.height(8.dp))
                }
                "multiselect" -> {
                    val selected = (answers[field.key] as? JsonArray)?.mapNotNull { it.jsonPrimitive.contentOrNull }?.toSet().orEmpty()
                    field.options.forEach { option ->
                        Row(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(7.dp)).clickable {
                                val next = if (option.value in selected) selected - option.value else selected + option.value
                                answers = answers + (field.key to buildJsonArray { next.forEach { add(JsonPrimitive(it)) } })
                            }.padding(vertical = 6.dp, horizontal = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            SelectionMark(option.value in selected, multiple = true)
                            Spacer(Modifier.width(9.dp))
                            Column {
                                Text(option.label, style = MaterialTheme.typography.bodyLarge)
                                option.description?.let { Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                }
                else -> {
                    val selected = answers[field.key]?.jsonPrimitive?.contentOrNull
                    if (field.options.isNotEmpty() && !field.custom) {
                        field.options.forEach { option ->
                            Row(
                                Modifier.fillMaxWidth().clip(RoundedCornerShape(7.dp)).clickable {
                                    answers = answers + (field.key to JsonPrimitive(option.value))
                                }.padding(vertical = 6.dp, horizontal = 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                SelectionMark(selected == option.value)
                                Spacer(Modifier.width(9.dp))
                                Text(option.label, style = MaterialTheme.typography.bodyLarge)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    } else {
                        TerminalField(
                            label = "",
                            value = selected.orEmpty(),
                            onValueChange = { value -> answers = if (value.isBlank()) answers - field.key else answers + (field.key to JsonPrimitive(value)) },
                            placeholder = field.placeholder ?: field.title,
                            keyboardType = when (field.format) { "email" -> androidx.compose.ui.text.input.KeyboardType.Email; "uri" -> androidx.compose.ui.text.input.KeyboardType.Uri; else -> androidx.compose.ui.text.input.KeyboardType.Text },
                        )
                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }
        Spacer(Modifier.height(4.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
            if (missing) {
                Text("Required", style = MaterialTheme.typography.labelSmall, color = OcxWarning, modifier = Modifier.padding(end = 8.dp))
            }
            TextButton(onClick = onCancel) { Text("Cancel", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            Spacer(Modifier.width(4.dp))
            Box(
                Modifier.clip(RoundedCornerShape(7.dp))
                    .background(if (missing) MaterialTheme.colorScheme.surfaceVariant else MaterialTheme.colorScheme.onBackground)
                    .clickable(enabled = !missing) { onSubmit(buildJsonObject { answers.forEach { (key, value) -> put(key, value) } }) }
                    .padding(horizontal = 16.dp, vertical = 9.dp),
            ) {
                Text(
                    "Submit",
                    style = MaterialTheme.typography.labelLarge,
                    color = if (missing) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.background,
                )
            }
        }
    }
}

private data class VoiceLanguage(val code: String, val label: String)

private val voiceLanguages = listOf(
    VoiceLanguage("", "Auto / device language"),
    VoiceLanguage("en-US", "English (US)"),
    VoiceLanguage("en-GB", "English (UK)"),
    VoiceLanguage("ar", "Arabic"),
    VoiceLanguage("zh-CN", "Chinese (Simplified)"),
    VoiceLanguage("zh-TW", "Chinese (Traditional)"),
    VoiceLanguage("nl-NL", "Dutch"),
    VoiceLanguage("fr-FR", "French"),
    VoiceLanguage("de-DE", "German"),
    VoiceLanguage("hi-IN", "Hindi"),
    VoiceLanguage("id-ID", "Indonesian"),
    VoiceLanguage("it-IT", "Italian"),
    VoiceLanguage("ja-JP", "Japanese"),
    VoiceLanguage("ko-KR", "Korean"),
    VoiceLanguage("pl-PL", "Polish"),
    VoiceLanguage("pt-BR", "Portuguese (Brazil)"),
    VoiceLanguage("ru-RU", "Russian"),
    VoiceLanguage("es-ES", "Spanish (Spain)"),
    VoiceLanguage("es-MX", "Spanish (Mexico)"),
    VoiceLanguage("tr-TR", "Turkish"),
    VoiceLanguage("uk-UA", "Ukrainian"),
    VoiceLanguage("vi-VN", "Vietnamese"),
)

private fun languageLabel(code: String): String =
    if (code.isBlank()) "Auto" else code.substringBefore('-').uppercase()
