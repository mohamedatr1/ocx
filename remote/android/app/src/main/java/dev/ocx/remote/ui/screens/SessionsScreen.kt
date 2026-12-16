package dev.ocx.remote.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.ProjectDto
import dev.ocx.remote.data.SessionDto
import dev.ocx.remote.data.long
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalSearchField
import dev.ocx.remote.ui.components.TerminalField
import dev.ocx.remote.ui.theme.OcxError

@Composable
fun SessionsScreen(viewModel: OcxViewModel, onOpenSession: (String, String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var query by remember { mutableStateOf("") }
    var createOpen by remember { mutableStateOf(false) }
    var createProjectId by remember { mutableStateOf<String?>(null) }
    var createTitle by remember { mutableStateOf("") }
    var creating by remember { mutableStateOf(false) }
    var createError by remember { mutableStateOf<String?>(null) }
    var renameTarget by remember { mutableStateOf<Pair<ProjectDto, SessionDto>?>(null) }
    LaunchedEffect(Unit) { viewModel.refreshHome() }
    // Merge the home recent list with every project's loaded sessions so the
    // screen shows the full library, not just the newest few.
    val allSessions = remember(state.recentSessions, state.sessions, state.projects) {
        val byKey = linkedMapOf<String, Pair<ProjectDto, SessionDto>>()
        state.recentSessions.forEach { (project, session) -> byKey["${project.id}:${session.id}"] = project to session }
        state.sessions.forEach { (projectId, list) ->
            val project = state.projects.firstOrNull { it.id == projectId } ?: return@forEach
            list.forEach { session -> byKey["$projectId:${session.id}"] = project to session }
        }
        byKey.values.sortedByDescending { it.second.time.long("updated") ?: 0L }
    }
    val sessions = allSessions.filter { (_, session) ->
        query.isBlank() || session.displayTitle.contains(query, true)
    }
    Column(Modifier.fillMaxSize()) {
        OcxTopBar("Sessions", subtitle = "${allSessions.size} sessions · ${state.projects.size} projects", actions = {
            Text(
                "Refresh",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.clickable { viewModel.refreshHome() }.padding(6.dp),
            )
            Text(
                "New",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.clickable { createOpen = true }.padding(6.dp),
            )
        })
        TerminalSearchField(
            value = query,
            onValueChange = { query = it },
            placeholder = "SEARCH RECENT SESSIONS",
            modifier = Modifier.padding(horizontal = 18.dp),
        )
        Spacer(Modifier.height(10.dp))
        if (sessions.isEmpty()) {
            EmptyState(Icons.Rounded.History, "No sessions", "Open a project to start a session or refresh from the host.")
        } else {
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 18.dp), contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 24.dp)) {
                items(sessions, key = { "${it.first.id}:${it.second.id}" }) { (project, session) ->
                    SessionRow(
                        project,
                        session,
                        onClick = { onOpenSession(project.id, session.id) },
                        onLongClick = { renameTarget = project to session },
                    )
                    Spacer(Modifier.height(7.dp))
                }
            }
        }
    }
    renameTarget?.let { (project, session) ->
        RenameSessionDialog(
            currentTitle = session.displayTitle,
            onDismiss = { renameTarget = null },
            onSave = { title, done ->
                viewModel.renameSession(project.id, session.id, title, onDone = done)
            },
        )
    }
    if (createOpen) {
        AlertDialog(
            onDismissRequest = { createOpen = false; createTitle = "" },
            title = { Text("New session") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Text("Choose a project, then give the session an optional title.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(10.dp))
                    state.projects.forEach { project ->
                        Text(
                            project.displayName,
                            style = MaterialTheme.typography.bodyLarge,
                            color = if (createProjectId == project.id) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onBackground,
                            modifier = Modifier.fillMaxWidth().clickable { createProjectId = project.id }.padding(vertical = 7.dp),
                        )
                    }
                    if (createProjectId != null) {
                        Spacer(Modifier.height(10.dp))
                        TerminalField(
                            label = "Title (optional)",
                            value = createTitle,
                            onValueChange = { createTitle = it },
                            placeholder = "New OCX session",
                        )
                    }
                    if (createError != null) {
                        Spacer(Modifier.height(8.dp))
                        Text(createError!!, style = MaterialTheme.typography.bodyMedium, color = OcxError)
                    }
                }
            },
            confirmButton = {
                TextButton(
                    enabled = createProjectId != null && !creating,
                    onClick = {
                        val projectId = createProjectId ?: return@TextButton
                        creating = true
                        createError = null
                        viewModel.createSession(
                            projectId,
                            createTitle.ifBlank { null },
                            null,
                            null,
                            onCreated = { sessionId ->
                                creating = false
                                createOpen = false
                                createTitle = ""
                                createProjectId = null
                                onOpenSession(projectId, sessionId)
                            },
                            onFailed = { message ->
                                creating = false
                                createError = message
                            },
                        )
                    },
                ) { Text(if (creating) "Creating..." else "Create", color = MaterialTheme.colorScheme.primary) }
            },
            dismissButton = { TextButton(enabled = !creating, onClick = { createOpen = false; createTitle = ""; createError = null }) { Text("Cancel", color = MaterialTheme.colorScheme.onSurfaceVariant) } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(14.dp),
        )
    }
}
