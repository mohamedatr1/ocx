package dev.ocx.remote.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.ActivityItem
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.HairlineRule
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxSuccess
import dev.ocx.remote.ui.theme.OcxWarning
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@Composable
fun ActivityScreen(viewModel: OcxViewModel, onOpenSession: (String, String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        OcxTopBar("Activity", subtitle = "real events / this connection", actions = {
            Text("Refresh", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onBackground, modifier = Modifier.clickable { viewModel.refreshHome() }.padding(6.dp))
        })
        if (state.activity.isEmpty()) {
            EmptyState(
                Icons.Rounded.Bolt,
                "No activity yet",
                "Prompts, tool calls, approvals and session results appear here while you are connected. Events received before this app session are not replayed.",
            )
        } else {
            LazyColumn(
                Modifier.fillMaxSize().padding(horizontal = 18.dp),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp),
            ) {
                items(state.activity, key = { it.id }) { item ->
                    ActivityRow(item, onClick = {
                        if (item.projectId != null && item.sessionId != null) onOpenSession(item.projectId, item.sessionId)
                    })
                }
            }
        }
    }
}

@Composable
private fun ActivityRow(item: ActivityItem, onClick: () -> Unit) {
    val (tag, color) = when (item.kind) {
        ActivityItem.Kind.Prompt -> "PROMPT" to MaterialTheme.colorScheme.primary
        ActivityItem.Kind.Response -> "REPLY" to OcxSuccess
        ActivityItem.Kind.Tool -> "TOOL" to MaterialTheme.colorScheme.onSurfaceVariant
        ActivityItem.Kind.Approval -> "PERMIT" to OcxWarning
        ActivityItem.Kind.File -> "FILE" to MaterialTheme.colorScheme.primary
        ActivityItem.Kind.Task -> "TASK" to OcxSuccess
        ActivityItem.Kind.Connection -> "LINK" to OcxWarning
        ActivityItem.Kind.Error -> "ERROR" to OcxError
    }
    Row(
        Modifier.fillMaxWidth().clickable(enabled = item.sessionId != null, onClick = onClick).padding(vertical = 10.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Text(
            Instant.ofEpochMilli(item.at).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("HH:mm")),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontFamily = FontFamily.Monospace,
            modifier = Modifier.width(38.dp),
        )
        Text(tag, style = MaterialTheme.typography.labelSmall, color = color, modifier = Modifier.width(58.dp), fontSize = 9.sp)
        Column(Modifier.weight(1f)) {
            Text(item.title, style = MaterialTheme.typography.bodyLarge)
            item.detail?.let {
                Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 3)
            }
        }
        if (item.sessionId != null) Text("›", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    HairlineRule()
}
