package dev.ocx.remote.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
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
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import dev.ocx.remote.ui.theme.OcxAccent
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxFaint
import dev.ocx.remote.ui.theme.OcxMono
import dev.ocx.remote.ui.theme.OcxMuted
import dev.ocx.remote.ui.theme.OcxSuccess
import dev.ocx.remote.ui.theme.OcxWarning
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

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
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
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
        onRefresh = { viewModel.refreshChat() },
        onReconnect = { viewModel.connect() },
        onDraft = { viewModel.saveDraft(it) },
        onSend = { viewModel.sendPrompt(it) },
        onStop = { viewModel.stop() },
        onReply = { approval, decision -> viewModel.reply(approval, decision) },
        onAgent = { viewModel.switchAgent(it) },
        onModel = { viewModel.switchModel(it) },
        onRunCommand = { name, text, result -> viewModel.runCommand(name, text, result) },
        onReplyForm = { form, answer -> viewModel.replyForm(form, answer) },
        onCancelForm = { form -> viewModel.cancelForm(form) },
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
    onRefresh: () -> Unit,
    onReconnect: () -> Unit,
    onDraft: (String) -> Unit,
    onSend: (String) -> Unit,
    onStop: () -> Unit,
    onReply: (Approval, String) -> Unit,
    onAgent: (String) -> Unit,
    onModel: (ModelRefDto) -> Unit,
    onRunCommand: (String, String, (Boolean) -> Unit) -> Unit = { _, _, _ -> },
    onReplyForm: (QuestionForm, JsonObject) -> Unit = { _, _ -> },
    onCancelForm: (QuestionForm) -> Unit = {},
) {
    var modelSheet by remember { mutableStateOf(false) }
    var showStopConfirm by remember { mutableStateOf(false) }
    var helpVisible by remember { mutableStateOf(false) }
    var unknownCommand by remember { mutableStateOf<String?>(null) }
    val listState = rememberLazyListState()
    val voiceLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull().orEmpty()
            if (spoken.isNotBlank()) onDraft((chat?.draft.orEmpty() + " " + spoken).trim())
        }
    }
    val launchVoice: () -> Unit = {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak a prompt for OCX")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        }
        runCatching { voiceLauncher.launch(intent) }
        Unit
    }
    fun submitText(raw: String) {
        val text = raw.trim()
        if (!text.startsWith("/")) {
            onSend(text)
            return
        }
        val name = text.substringAfter('/').substringBefore(' ').lowercase()
        val args = text.substringAfter(' ', "").trim()
        if (name in setOf("help", "status", "files", "diff", "model", "models", "agent", "agents", "sessions", "projects", "new", "stop", "voice", "mic", "questions", "clear")) onDraft("")
        when (name) {
            "help" -> helpVisible = true
            "status" -> helpVisible = true
            "files" -> onFiles()
            "diff" -> onDiff()
            "model", "models" -> modelSheet = true
            "agent", "agents" -> modelSheet = true
            "sessions" -> onSessions()
            "projects" -> onProjects()
            "new" -> onNewSession()
            "stop" -> onStop()
            "voice", "mic" -> launchVoice()
            "questions" -> helpVisible = true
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
            listState.scrollToItem((chat?.messages?.size ?: 1) - 1)
        }
    }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxWidth()) {
            Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = 14.dp, top = 10.dp, bottom = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("←", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.onBackground, modifier = Modifier.clickable(onClick = onBack).padding(4.dp))
                Spacer(Modifier.width(8.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        chat?.session?.displayTitle ?: "Session",
                        style = MaterialTheme.typography.titleLarge,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        "$projectName  /  ${sessionId.take(14)}",
                        style = MaterialTheme.typography.labelSmall,
                        color = OcxFaint,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp), horizontalArrangement = Arrangement.End) {
                Text("[SYNC]", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.clickable(onClick = onRefresh).padding(5.dp))
                Text("[FILES]", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.clickable(onClick = onFiles).padding(5.dp))
                Text("[DIFF]", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.clickable(onClick = onDiff).padding(5.dp))
            }
            HairlineRule()
        }
        if (status != ConnectionStatus.Online) {
            ConnectionBanner(status, onRetry = onReconnect)
        }
        if (chat == null || chat.loading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = OcxAccent, strokeWidth = 1.5.dp, modifier = Modifier.size(22.dp))
            }
            return@Column
        }
        if (chat.error != null) {
            ErrorStrip(chat.error, onRetry = onRefresh)
        }
        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            if (chat.messages.isEmpty()) {
                item {
                    Column(Modifier.fillMaxWidth().padding(top = 44.dp)) {
                        Text("SESSION READY", style = MaterialTheme.typography.labelSmall, color = OcxFaint, letterSpacing = 1.2.sp)
                        Spacer(Modifier.height(8.dp))
                        Text("Send a prompt to continue on the host.", style = MaterialTheme.typography.headlineMedium)
                    }
                }
            }
            items(chat.messages, key = { it.id }) { entry ->
                when (entry) {
                    is ChatEntry.User -> UserMessage(entry)
                    is ChatEntry.Assistant -> AssistantMessage(entry)
                    is ChatEntry.System -> SystemMessage(entry.text)
                    is ChatEntry.Shell -> ToolCard(ToolPart(entry.id, "shell", entry.status, entry.command, entry.output, null))
                }
            }
            if (chat.approvals.isNotEmpty()) {
                item {
                    Spacer(Modifier.height(12.dp))
                    Text("PERMISSION QUEUE", style = MaterialTheme.typography.labelSmall, color = OcxWarning, letterSpacing = 1.1.sp)
                    Spacer(Modifier.height(6.dp))
                    HairlineRule()
                }
                items(chat.approvals, key = { it.id }) { approval ->
                    ApprovalCard(approval, onDecision = { decision -> onReply(approval, decision) })
                }
            }
            if (chat.forms.isNotEmpty()) {
                item {
                    Spacer(Modifier.height(12.dp))
                    Text("QUESTIONS", style = MaterialTheme.typography.labelSmall, color = OcxAccent, letterSpacing = 1.1.sp)
                    Spacer(Modifier.height(6.dp))
                    HairlineRule()
                }
                items(chat.forms, key = { it.id }) { form ->
                    QuestionCard(form, onSubmit = { answer -> onReplyForm(form, answer) }, onCancel = { onCancelForm(form) })
                }
            }
        }
        val commandQuery = chat.draft.takeIf { it.startsWith("/") && !it.contains(" ") && it.length > 1 }?.drop(1)?.lowercase()
        if (commandQuery != null) {
            val matches = localCommands.filter { it.name.startsWith(commandQuery) } + chat.commands
                .filter { it.name.lowercase().startsWith(commandQuery) }
                .map { LocalCommand(it.name, it.description ?: "OpenCode command", Icons.Rounded.Terminal) }
            if (matches.isNotEmpty()) {
                CommandSuggestions(matches.take(6)) { command ->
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
            onStop = { showStopConfirm = true },
            onPickModel = { modelSheet = true },
            onVoice = launchVoice,
        )
    }
    if (modelSheet) {
        ModalBottomSheet(
            onDismissRequest = { modelSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(0.dp),
            dragHandle = null,
        ) {
            chat?.let { current ->
                ModelAgentSheet(
                    chat = current,
                    onAgent = { onAgent(it); modelSheet = false },
                    onModel = { onModel(it.ref); modelSheet = false },
                )
            }
        }
    }
    if (showStopConfirm) {
        AlertDialog(
            onDismissRequest = { showStopConfirm = false },
            title = { Text("Interrupt execution?") },
            text = { Text("Stops the active run on the host. Completed messages and tool results remain in the session.") },
            confirmButton = { TextButton(onClick = { showStopConfirm = false; onStop() }) { Text("INTERRUPT", color = OcxError) } },
            dismissButton = { TextButton(onClick = { showStopConfirm = false }) { Text("KEEP RUNNING") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(0.dp),
        )
    }
    if (helpVisible) {
        AlertDialog(
            onDismissRequest = { helpVisible = false },
            title = { Text("Remote commands") },
            text = {
                Text(
                    localCommands.joinToString("\n") { "/${it.name.padEnd(11)} ${it.description}" } +
                        (if (chat?.commands.isNullOrEmpty() == false) "\n\nOPENCODE COMMANDS\n" + chat.commands.take(30).joinToString("\n") { "/${it.name.padEnd(11)} ${it.description.orEmpty()}" } else ""),
                    fontFamily = OcxMono,
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = { TextButton(onClick = { helpVisible = false }) { Text("CLOSE") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(0.dp),
        )
    }
    if (unknownCommand != null) {
        AlertDialog(
            onDismissRequest = { unknownCommand = null },
            title = { Text("Unknown command") },
            text = { Text(unknownCommand!!) },
            confirmButton = { TextButton(onClick = { unknownCommand = null }) { Text("CLOSE") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(0.dp),
        )
    }
}

@Composable
private fun ConnectionBanner(status: ConnectionStatus, onRetry: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(OcxWarning.copy(alpha = 0.06f)).padding(horizontal = 16.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.width(2.dp).height(18.dp).background(OcxWarning))
        Spacer(Modifier.width(8.dp))
        Text(
            when (status) {
                ConnectionStatus.Connecting -> "RECONNECTING TO HOST"
                ConnectionStatus.Degraded -> "LIVE STREAM INTERRUPTED / REQUESTING SNAPSHOT"
                else -> "HOST UNREACHABLE"
            },
            style = MaterialTheme.typography.labelSmall,
            color = OcxWarning,
            modifier = Modifier.weight(1f),
        )
        Text("RETRY", Modifier.clickable(onClick = onRetry).padding(4.dp), style = MaterialTheme.typography.labelSmall, color = OcxWarning)
    }
}

@Composable
private fun TranscriptLabel(label: String, at: Long, accent: Boolean = false) {
    Column(Modifier.width(42.dp)) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = if (accent) OcxAccent else OcxFaint, letterSpacing = 0.6.sp)
        Text(
            if (at > 0) Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("HH:mm")) else "",
            style = MaterialTheme.typography.labelSmall,
            color = OcxFaint,
            fontSize = 9.sp,
        )
    }
}

@Composable
private fun UserMessage(entry: ChatEntry.User) {
    Column(Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 12.dp)) {
        HairlineRule()
        Spacer(Modifier.height(10.dp))
        Row(Modifier.fillMaxWidth()) {
            TranscriptLabel("YOU", entry.createdAt)
            Column(Modifier.weight(1f)) {
                Text(entry.text, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onBackground)
                Spacer(Modifier.height(5.dp))
                val (label, color) = when (entry.delivery) {
                    DeliveryState.Sending -> "SENDING" to OcxMuted
                    DeliveryState.Accepted -> "ACCEPTED" to OcxSuccess
                    DeliveryState.Running -> "RUNNING" to OcxWarning
                    DeliveryState.Completed -> "COMPLETED" to OcxSuccess
                    DeliveryState.Failed -> "NOT ACCEPTED" to OcxError
                    DeliveryState.Unknown -> "UNCONFIRMED / CHECK SESSION" to OcxError
                    DeliveryState.Draft -> "DRAFT" to OcxMuted
                }
                Text(label, style = MaterialTheme.typography.labelSmall, color = color, fontSize = 9.sp)
            }
        }
    }
}

@Composable
private fun AssistantMessage(entry: ChatEntry.Assistant) {
    Column(Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 14.dp)) {
        Row(Modifier.fillMaxWidth()) {
            TranscriptLabel("OCX", entry.createdAt, accent = true)
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(entry.agent ?: "assistant", style = MaterialTheme.typography.labelSmall, color = OcxMuted)
                    entry.model?.let {
                        Text("  /  $it", style = MaterialTheme.typography.labelSmall, color = OcxFaint, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    if (entry.streaming) {
                        Spacer(Modifier.width(8.dp))
                        Box(Modifier.size(4.dp).background(OcxAccent))
                        Spacer(Modifier.width(5.dp))
                        Text("LIVE", style = MaterialTheme.typography.labelSmall, color = OcxAccent, fontSize = 9.sp)
                    }
                }
                Spacer(Modifier.height(7.dp))
                if (entry.reasoning.isNotBlank()) {
                    var expanded by remember(entry.id) { mutableStateOf(false) }
                    Row(Modifier.clickable { expanded = !expanded }.padding(bottom = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(if (expanded) "−" else "+", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
                        Spacer(Modifier.width(5.dp))
                        Text("REASONING", style = MaterialTheme.typography.labelSmall, color = OcxFaint, letterSpacing = 0.7.sp)
                    }
                    if (expanded) {
                        Text(entry.reasoning, style = MaterialTheme.typography.bodyMedium, color = OcxMuted, modifier = Modifier.padding(bottom = 8.dp))
                    }
                }
                if (entry.text.isNotBlank()) MarkdownText(entry.text)
                entry.tools.forEach { tool ->
                    Spacer(Modifier.height(7.dp))
                    ToolCard(tool)
                }
                entry.error?.let {
                    Spacer(Modifier.height(6.dp))
                    ErrorStrip(it)
                }
            }
        }
    }
}

@Composable
private fun SystemMessage(text: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        HairlineRule(Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant)
        Text("  $text  ", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
        HairlineRule(Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
private fun ToolCard(tool: ToolPart) {
    var expanded by remember(tool.id, tool.status) { mutableStateOf(false) }
    val success = tool.status == "completed" || tool.status == "success"
    val running = tool.status == "running" || tool.status == "streaming"
    val color = when {
        success -> OcxSuccess
        running -> OcxWarning
        else -> OcxError
    }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(2.dp)).background(MaterialTheme.colorScheme.surface)
            .clickable { expanded = !expanded },
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("▸", style = MaterialTheme.typography.labelSmall, color = color)
            Spacer(Modifier.width(7.dp))
            Text(tool.name, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurface, fontFamily = OcxMono)
            Spacer(Modifier.width(8.dp))
            Text(tool.status.uppercase(), style = MaterialTheme.typography.labelSmall, color = color, fontSize = 9.sp)
            Spacer(Modifier.weight(1f))
            if (tool.input.isNotBlank()) {
                Text(
                    tool.input.replace(Regex("\\s+"), " ").take(40),
                    style = MaterialTheme.typography.labelSmall,
                    color = OcxFaint,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.widthIn(max = 150.dp),
                )
            }
            Icon(if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, null, tint = OcxFaint, modifier = Modifier.size(14.dp))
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
    Column(Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
        Row {
            Box(Modifier.width(2.dp).background(OcxWarning))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("PERMISSION  /  ${approval.action.uppercase()}", style = MaterialTheme.typography.labelSmall, color = OcxWarning, letterSpacing = 0.8.sp)
                approval.message?.let {
                    Spacer(Modifier.height(4.dp))
                    Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                approval.resources.take(8).forEach { resource ->
                    Text(
                        resource,
                        style = MaterialTheme.typography.bodyMedium,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(top = 3.dp),
                    )
                }
                Spacer(Modifier.height(9.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    DecisionButton("REJECT", OcxError) { onDecision("reject") }
                    DecisionButton("ONCE", OcxSuccess) { confirmOnce = true }
                    DecisionButton("ALWAYS", OcxMuted) { confirmAlways = true }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        HairlineRule()
    }
    if (confirmOnce) {
        AlertDialog(
            onDismissRequest = { confirmOnce = false },
            title = { Text("Allow this operation?") },
            text = { Text("The host executes this request once.\n\n${approval.action}\n${approval.resources.joinToString("\n")}") },
            confirmButton = { TextButton(onClick = { confirmOnce = false; onDecision("once") }) { Text("ALLOW ONCE", color = OcxSuccess) } },
            dismissButton = { TextButton(onClick = { confirmOnce = false }) { Text("CANCEL") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(0.dp),
        )
    }
    if (confirmAlways) {
        AlertDialog(
            onDismissRequest = { confirmAlways = false },
            title = { Text("Save this permission?") },
            text = { Text("Adds a saved permission on the host for this action and resource. Future matching requests will be allowed automatically.") },
            confirmButton = { TextButton(onClick = { confirmAlways = false; onDecision("always") }) { Text("ALWAYS ALLOW", color = OcxWarning) } },
            dismissButton = { TextButton(onClick = { confirmAlways = false }) { Text("CANCEL") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(0.dp),
        )
    }
}

@Composable
private fun DecisionButton(label: String, color: Color, onClick: () -> Unit) {
    androidx.compose.material3.OutlinedButton(
        onClick = onClick,
        shape = RoundedCornerShape(2.dp),
        border = BorderStroke(1.dp, color.copy(alpha = 0.5f)),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 9.dp, vertical = 2.dp),
        modifier = Modifier.height(30.dp),
    ) { Text(label, color = color, style = MaterialTheme.typography.labelSmall, fontSize = 9.sp) }
}

@Composable
private fun Composer(
    chat: ChatState,
    onDraft: (String) -> Unit,
    onSend: (String) -> Unit,
    onStop: () -> Unit,
    onPickModel: () -> Unit,
    onVoice: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Column(
        Modifier.fillMaxWidth().background(colors.background).navigationBarsPadding().imePadding().padding(horizontal = 12.dp, vertical = 9.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("AGENT ", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
            Text(chat.selectedAgent ?: "default", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.clickable(onClick = onPickModel))
            Text("  /  ", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
            Text(chat.selectedModel?.label ?: "model", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.clickable(onClick = onPickModel))
            Spacer(Modifier.weight(1f))
            if (chat.running) Text("● RUNNING", style = MaterialTheme.typography.labelSmall, color = OcxWarning, fontSize = 9.sp)
        }
        Spacer(Modifier.height(6.dp))
        Row(
            Modifier.fillMaxWidth().background(colors.surface, RoundedCornerShape(2.dp)).padding(start = 10.dp, end = 6.dp, top = 8.dp, bottom = 6.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            Text(">", style = MaterialTheme.typography.bodyLarge, color = OcxAccent, fontFamily = OcxMono)
            Spacer(Modifier.width(7.dp))
            Box(Modifier.weight(1f).padding(bottom = 2.dp)) {
                if (chat.draft.isEmpty()) Text("Message the host…", color = OcxFaint, style = MaterialTheme.typography.bodyLarge)
                BasicTextField(
                    value = chat.draft,
                    onValueChange = onDraft,
                    textStyle = MaterialTheme.typography.bodyLarge.copy(color = colors.onSurface),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Default),
                    maxLines = 7,
                    cursorBrush = SolidColor(OcxAccent),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Spacer(Modifier.width(4.dp))
            IconButton(onClick = onVoice, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Rounded.Mic, contentDescription = "Voice prompt", tint = OcxMuted, modifier = Modifier.size(17.dp))
            }
            Spacer(Modifier.width(2.dp))
            Box(
                Modifier.size(34.dp).background(if (chat.running) OcxError.copy(alpha = 0.12f) else colors.onBackground, RoundedCornerShape(2.dp))
                    .clickable(enabled = chat.running || chat.draft.isNotBlank()) {
                        if (chat.running) onStop() else onSend(chat.draft)
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    if (chat.running) Icons.Rounded.Stop else Icons.Rounded.ArrowUpward,
                    contentDescription = if (chat.running) "Stop" else "Send",
                    tint = if (chat.running) OcxError else colors.background,
                    modifier = Modifier.size(17.dp),
                )
            }
        }
        Spacer(Modifier.height(4.dp))
        Text(
            if (chat.running) "HOST EXECUTING  /  STOP INTERRUPTS THIS RUN" else "SIGNED REQUEST  /  REAL OCX SESSION",
            style = MaterialTheme.typography.labelSmall,
            color = OcxFaint,
            fontSize = 9.sp,
        )
    }
}

@Composable
private fun ModelAgentSheet(chat: ChatState, onAgent: (String) -> Unit, onModel: (ModelOption) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp).padding(bottom = 28.dp)) {
        Text("SESSION CONFIGURATION", style = MaterialTheme.typography.labelSmall, color = OcxFaint, letterSpacing = 1.sp)
        Spacer(Modifier.height(6.dp))
        Text("Agent and model", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(14.dp))
        HairlineRule()
        Text("AGENT", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.padding(top = 14.dp, bottom = 4.dp))
        chat.agents.take(20).forEach { agent ->
            OptionRow(agent.name, agent.description ?: agent.id, selected = chat.selectedAgent == agent.id) { onAgent(agent.id) }
        }
        Text("MODEL", style = MaterialTheme.typography.labelSmall, color = OcxMuted, modifier = Modifier.padding(top = 16.dp, bottom = 4.dp))
        chat.models.take(40).forEach { model ->
            OptionRow(model.name, model.providerId, selected = chat.selectedModel?.id == model.id && chat.selectedModel?.providerID == model.providerId) { onModel(model) }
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
            Text(subtitle, style = MaterialTheme.typography.labelSmall, color = OcxFaint, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (selected) {
            Text("ACTIVE", style = MaterialTheme.typography.labelSmall, color = OcxAccent)
            Spacer(Modifier.width(5.dp))
            Icon(Icons.Rounded.Check, null, tint = OcxAccent, modifier = Modifier.size(14.dp))
        }
    }
    HairlineRule()
}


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
    LocalCommand("stop", "Interrupt the active run", Icons.Rounded.Stop),
    LocalCommand("voice", "Dictate a prompt with Android voice input", Icons.Rounded.Mic),
    LocalCommand("questions", "Show pending host questions", Icons.Rounded.QuestionAnswer),
    LocalCommand("clear", "Clear the composer", Icons.Rounded.Clear),
)

@Composable
private fun CommandSuggestions(commands: List<LocalCommand>, onPick: (LocalCommand) -> Unit) {
    Column(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(horizontal = 12.dp, vertical = 6.dp)) {
        Text("COMMANDS", style = MaterialTheme.typography.labelSmall, color = OcxFaint, letterSpacing = 1.sp)
        commands.forEach { command ->
            Row(
                Modifier.fillMaxWidth().clickable { onPick(command) }.padding(vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(command.icon, null, tint = OcxAccent, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(7.dp))
                Text("/${command.name}", style = MaterialTheme.typography.labelLarge, color = OcxAccent, modifier = Modifier.width(105.dp))
                Text(command.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
private fun QuestionCard(form: QuestionForm, onSubmit: (JsonObject) -> Unit, onCancel: () -> Unit) {
    var answers by remember(form.id) { mutableStateOf<Map<String, kotlinx.serialization.json.JsonElement>>(emptyMap()) }
    val activeFields = form.fields.filter { formFieldActive(it, answers) }
    val missing = activeFields.any { it.required && answers[it.key] == null }
    Column(Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("QUESTION", style = MaterialTheme.typography.labelSmall, color = OcxAccent, letterSpacing = 1.sp)
            Spacer(Modifier.weight(1f))
            Text(form.id.take(18), style = MaterialTheme.typography.labelSmall, color = OcxFaint)
        }
        Spacer(Modifier.height(5.dp))
        Text(form.title, style = MaterialTheme.typography.headlineMedium)
        form.description?.let {
            Spacer(Modifier.height(3.dp))
            Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(8.dp))
        activeFields.forEach { field ->
            when (field.type) {
                "boolean" -> {
                    val selected = answers[field.key]?.jsonPrimitive?.booleanOrNull ?: false
                    Row(Modifier.fillMaxWidth().clickable {
                        answers = answers + (field.key to JsonPrimitive(!selected))
                    }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(if (selected) "[x]" else "[ ]", style = MaterialTheme.typography.labelLarge, color = if (selected) OcxAccent else OcxMuted)
                        Spacer(Modifier.width(8.dp))
                        Text(field.title, style = MaterialTheme.typography.bodyLarge)
                    }
                }
                "number", "integer" -> {
                    val current = answers[field.key]?.jsonPrimitive?.contentOrNull.orEmpty()
                    TerminalField(
                        label = field.title,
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
                    Text(field.title, style = MaterialTheme.typography.labelSmall, color = OcxMuted)
                    field.options.forEach { option ->
                        Row(Modifier.fillMaxWidth().clickable {
                            val next = if (option.value in selected) selected - option.value else selected + option.value
                            answers = answers + (field.key to buildJsonArray { next.forEach { add(JsonPrimitive(it)) } })
                        }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(if (option.value in selected) "[x]" else "[ ]", style = MaterialTheme.typography.labelLarge, color = if (option.value in selected) OcxAccent else OcxMuted)
                            Spacer(Modifier.width(8.dp))
                            Column { Text(option.label, style = MaterialTheme.typography.bodyLarge); option.description?.let { Text(it, style = MaterialTheme.typography.labelSmall, color = OcxFaint) } }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                }
                else -> {
                    val selected = answers[field.key]?.jsonPrimitive?.contentOrNull
                    if (field.options.isNotEmpty() && !field.custom) {
                        Text(field.title, style = MaterialTheme.typography.labelSmall, color = OcxMuted)
                        field.options.forEach { option ->
                            Row(Modifier.fillMaxWidth().clickable { answers = answers + (field.key to JsonPrimitive(option.value)) }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(if (selected == option.value) "(•)" else "( )", style = MaterialTheme.typography.labelLarge, color = if (selected == option.value) OcxAccent else OcxMuted)
                                Spacer(Modifier.width(7.dp))
                                Text(option.label, style = MaterialTheme.typography.bodyLarge)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    } else {
                        TerminalField(
                            label = field.title,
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
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
            if (missing) Text("ANSWER REQUIRED", style = MaterialTheme.typography.labelSmall, color = OcxWarning, modifier = Modifier.padding(end = 10.dp))
            TextButton(onClick = onCancel) { Text("CANCEL", color = OcxMuted) }
            Spacer(Modifier.width(4.dp))
            TextButton(
                enabled = !missing,
                onClick = { onSubmit(buildJsonObject { answers.forEach { (key, value) -> put(key, value) } }) },
            ) { Text("ANSWER", color = if (missing) OcxFaint else OcxAccent) }
        }
        HairlineRule()
    }
}
