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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.AppState
import dev.ocx.remote.data.Approval
import dev.ocx.remote.data.ConnectionStatus
import dev.ocx.remote.data.ProjectDto
import dev.ocx.remote.data.SessionDto
import dev.ocx.remote.data.long
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.HairlineRule
import dev.ocx.remote.ui.components.OcxListRow
import dev.ocx.remote.ui.components.SectionTitle
import dev.ocx.remote.ui.components.StatusPill
import dev.ocx.remote.ui.components.Tone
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
fun HomeScreen(
    viewModel: OcxViewModel,
    onOpenProject: (String) -> Unit,
    onOpenSession: (String, String) -> Unit,
    onProjects: () -> Unit,
    onActivity: () -> Unit,
    onSettings: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    HomeContent(
        state = state,
        onOpenProject = onOpenProject,
        onOpenSession = onOpenSession,
        onProjects = onProjects,
        onActivity = onActivity,
        onSettings = onSettings,
        onRefresh = { viewModel.refreshHome() },
        onReconnect = { viewModel.connect() },
    )
}

@Composable
fun HomeContent(
    state: AppState,
    onOpenProject: (String) -> Unit,
    onOpenSession: (String, String) -> Unit,
    onProjects: () -> Unit,
    onActivity: () -> Unit,
    onSettings: () -> Unit,
    onRefresh: () -> Unit,
    onReconnect: () -> Unit,
) {
    LazyColumn(
        Modifier.fillMaxSize().padding(horizontal = 18.dp),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(top = 18.dp, bottom = 26.dp),
    ) {
        item {
            Row(verticalAlignment = Alignment.Top) {
                Column(Modifier.weight(1f)) {
                    Text("OCX REMOTE  /  LOCAL HOST", style = MaterialTheme.typography.labelSmall, color = OcxFaint, letterSpacing = 1.sp)
                    Spacer(Modifier.height(5.dp))
                    Text(
                        state.connection?.displayName ?: "No computer",
                        style = MaterialTheme.typography.displaySmall,
                        fontFamily = OcxMono,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Text(
                    "[CFG]",
                    style = MaterialTheme.typography.labelSmall,
                    color = OcxMuted,
                    modifier = Modifier.clickable(onClick = onSettings).padding(8.dp),
                )
            }
            Spacer(Modifier.height(14.dp))
            HairlineRule()
            ConnectionStrip(state, onRefresh = onRefresh, onReconnect = onReconnect)
        }
        if (state.attention.isNotEmpty()) {
            item { SectionTitle("Attention", index = "01") }
            items(state.attention, key = { it.id }) { approval ->
                ApprovalRow(approval, state, onOpen = {
                    val projectId = approvalProject(state, approval)
                    if (projectId != null) onOpenSession(projectId, approval.sessionId)
                })
                HairlineRule()
            }
        }
        item { SectionTitle("Sessions", action = "All projects" to onProjects, index = if (state.attention.isEmpty()) "01" else "02") }
        if (state.projectsLoading && state.recentSessions.isEmpty()) {
            item { LoadingRow("Reading host state") }
        } else if (state.recentSessions.isEmpty()) {
            item {
                EmptyState(
                    icon = Icons.Rounded.Refresh,
                    title = "No sessions loaded",
                    body = if (state.status == ConnectionStatus.Online) "Open a project to start or continue a real OCX session." else "Reconnect to read the host session list.",
                )
            }
        } else {
            items(state.recentSessions, key = { "${it.first.id}:${it.second.id}" }) { (project, session) ->
                SessionRow(project, session, onClick = { onOpenSession(project.id, session.id) })
                HairlineRule()
            }
        }
        item { SectionTitle("Projects", action = "Index" to onProjects, index = if (state.attention.isEmpty()) "02" else "03") }
        if (state.projects.isEmpty() && !state.projectsLoading) {
            item {
                Text(
                    "No projects are visible to this device. Check the host project policy.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = OcxMuted,
                    modifier = Modifier.padding(vertical = 12.dp),
                )
            }
        } else {
            items(state.projects.take(6), key = { it.id }) { project ->
                ProjectRow(project, onClick = { onOpenProject(project.id) })
                HairlineRule()
            }
        }
        item {
            Spacer(Modifier.height(20.dp))
            Row(
                Modifier.fillMaxWidth().clickable(onClick = onActivity).padding(vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("ACTIVITY LOG", style = MaterialTheme.typography.labelSmall, color = OcxMuted, letterSpacing = 1.sp, modifier = Modifier.weight(1f))
                Text("${state.activity.size.toString().padStart(2, '0')} EVENTS", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
                Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, tint = OcxMuted, modifier = Modifier.size(15.dp))
            }
            HairlineRule()
            if (state.error != null) {
                Spacer(Modifier.height(10.dp))
                Text(state.error!!, style = MaterialTheme.typography.bodyMedium, color = OcxError)
            }
        }
    }
}

@Composable
private fun ConnectionStrip(state: AppState, onRefresh: () -> Unit, onReconnect: () -> Unit) {
    val online = state.status == ConnectionStatus.Online
    Row(Modifier.fillMaxWidth().padding(top = 11.dp, bottom = 11.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(5.dp).background(if (online) OcxSuccess else OcxWarning, RoundedCornerShape(1.dp)))
        Spacer(Modifier.width(7.dp))
        Text(
            when (state.status) {
                ConnectionStatus.Online -> "CONNECTED"
                ConnectionStatus.Connecting -> "CONNECTING"
                ConnectionStatus.Degraded -> "DEGRADED"
                ConnectionStatus.Offline -> "UNREACHABLE"
                ConnectionStatus.Disconnected -> "OFFLINE"
            },
            style = MaterialTheme.typography.labelSmall,
            color = if (online) OcxSuccess else OcxWarning,
            letterSpacing = 0.9.sp,
        )
        Spacer(Modifier.width(10.dp))
        Text("OPENCODE ${state.health?.upstream ?: "—"}", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
        Spacer(Modifier.weight(1f))
        Text(
            if (online) "[SYNC]" else "[RETRY]",
            style = MaterialTheme.typography.labelSmall,
            color = OcxAccent,
            modifier = Modifier.clickable(onClick = if (online) onRefresh else onReconnect).padding(5.dp),
        )
    }
    Text(
        state.connection?.baseUrl?.substringAfter("://") ?: "not paired",
        style = MaterialTheme.typography.bodyMedium,
        fontFamily = FontFamily.Monospace,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
    Spacer(Modifier.height(3.dp))
    Text(
        "last sync ${relativeTime(state.lastSync)}  /  ${state.projects.size} projects  /  ${state.connection?.deviceName ?: "device"}",
        style = MaterialTheme.typography.labelSmall,
        color = OcxFaint,
    )
}

@Composable
fun ProjectRow(project: ProjectDto, onClick: () -> Unit) {
    OcxListRow(
        onClick = onClick,
        leading = {
            Box(Modifier.size(28.dp).background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(2.dp)), contentAlignment = Alignment.Center) {
                Text("[]", style = MaterialTheme.typography.labelSmall, color = OcxAccent)
            }
        },
        title = project.displayName,
        subtitle = project.directory,
        meta = project.vcs?.uppercase() ?: "DIR",
        metaColor = OcxFaint,
        trailing = { Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, tint = OcxFaint, modifier = Modifier.size(15.dp)) },
    )
}

@Composable
fun SessionRow(project: ProjectDto, session: SessionDto, onClick: () -> Unit) {
    val marker = when {
        session.isBusy || session.status == "busy" -> OcxWarning
        session.outcome == "failed" -> OcxError
        session.outcome == "succeeded" -> OcxSuccess
        else -> OcxFaint
    }
    OcxListRow(
        onClick = onClick,
        leading = { Box(Modifier.size(5.dp).background(marker, RoundedCornerShape(1.dp))) },
        title = session.displayTitle,
        subtitle = "${project.displayName}  /  ${project.directory}",
        meta = relativeTime(session.time.long("updated") ?: 0L),
        metaColor = OcxFaint,
        trailing = {
            Text(
                when {
                    session.isBusy || session.status == "busy" -> "RUN"
                    session.outcome == "failed" -> "ERR"
                    session.outcome == "succeeded" -> "OK"
                    else -> "IDLE"
                },
                style = MaterialTheme.typography.labelSmall,
                color = marker,
            )
        },
    )
}

@Composable
private fun ApprovalRow(approval: Approval, state: AppState, onOpen: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onOpen).padding(vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.width(2.dp).height(36.dp).background(OcxWarning))
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text("PERMISSION  /  ${approval.action}", style = MaterialTheme.typography.labelSmall, color = OcxWarning, letterSpacing = 0.7.sp)
            Spacer(Modifier.height(3.dp))
            Text(
                approval.resources.firstOrNull() ?: approval.message ?: "Review requested operation",
                style = MaterialTheme.typography.bodyMedium,
                fontFamily = FontFamily.Monospace,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Text("REVIEW", style = MaterialTheme.typography.labelSmall, color = OcxAccent)
        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, tint = OcxAccent, modifier = Modifier.size(14.dp))
    }
}

@Composable
fun LoadingRow(label: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 22.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
        Text(label.uppercase(), style = MaterialTheme.typography.labelSmall, color = OcxMuted)
        Spacer(Modifier.width(8.dp))
        Text("···", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
    }
}

fun approvalProject(state: AppState, approval: Approval): String? {
    approval.projectId?.let { return it }
    state.recentSessions.firstOrNull { it.second.id == approval.sessionId }?.first?.id?.let { return it }
    state.projects.firstOrNull()?.id?.let { return it }
    return null
}

fun relativeTime(epochMillis: Long): String {
    if (epochMillis <= 0) return "never"
    val delta = (System.currentTimeMillis() - epochMillis).coerceAtLeast(0)
    return when {
        delta < 60_000 -> "now"
        delta < 3_600_000 -> "${delta / 60_000}m"
        delta < 86_400_000 -> "${delta / 3_600_000}h"
        delta < 604_800_000 -> "${delta / 86_400_000}d"
        else -> Instant.ofEpochMilli(epochMillis).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("MMM d"))
    }
}
