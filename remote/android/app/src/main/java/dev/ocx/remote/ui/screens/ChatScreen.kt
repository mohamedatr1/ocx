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
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Stop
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
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.Approval
import dev.ocx.remote.data.ChatEntry
import dev.ocx.remote.data.ChatState
import dev.ocx.remote.data.ConnectionStatus
import dev.ocx.remote.data.DeliveryState
import dev.ocx.remote.data.ModelOption
import dev.ocx.remote.data.ModelRefDto
import dev.ocx.remote.data.ToolPart
import dev.ocx.remote.ui.components.CodeBlock
import dev.ocx.remote.ui.components.ErrorStrip
import dev.ocx.remote.ui.components.HairlineRule
import dev.ocx.remote.ui.components.MarkdownText
import dev.ocx.remote.ui.components.OcxTopBar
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
        onRefresh = { viewModel.refreshChat() },
        onReconnect = { viewModel.connect() },
        onDraft = { viewModel.saveDraft(it) },
        onSend = { viewModel.sendPrompt(it) },
        onStop = { viewModel.stop() },
        onReply = { approval, decision -> viewModel.reply(approval, decision) },
        onAgent = { viewModel.switchAgent(it) },
        onModel = { viewModel.switchModel(it) },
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
    onRefresh: () -> Unit,
    onReconnect: () -> Unit,
    onDraft: (String) -> Unit,
    onSend: (String) -> Unit,
    onStop: () -> Unit,
    onReply: (Approval, String) -> Unit,
    onAgent: (String) -> Unit,
    onModel: (ModelRefDto) -> Unit,
) {
    var modelSheet by remember { mutableStateOf(false) }
    var showStopConfirm by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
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
            listState.animateScrollToItem((chat?.messages?.size ?: 1) - 1)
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
        }
        HairlineRule()
        Composer(
            chat = chat,
            onDraft = onDraft,
            onSend = onSend,
            onStop = { showStopConfirm = true },
            onPickModel = { modelSheet = true },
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
            Spacer(Modifier.width(6.dp))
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
