package dev.ocx.remote.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.FolderOpen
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.ProjectDto
import dev.ocx.remote.data.SessionDto
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.ErrorStrip
import dev.ocx.remote.ui.components.OcxCard
import dev.ocx.remote.ui.components.OcxPrimaryButton
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalField
import dev.ocx.remote.ui.components.TerminalSearchField
import dev.ocx.remote.ui.components.StatusPill
import dev.ocx.remote.ui.components.Tone
import dev.ocx.remote.ui.theme.OcxError

@Composable
fun ProjectsScreen(viewModel: OcxViewModel, onOpenProject: (String) -> Unit, onAddComputer: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var query by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { viewModel.loadProjects() }
    val filtered = state.projects.filter {
        query.isBlank() || it.displayName.contains(query, true) || it.directory.contains(query, true)
    }
    Column(Modifier.fillMaxSize()) {
        OcxTopBar("Projects", subtitle = "${state.projects.size} visible on this host")
        TerminalSearchField(
            value = query,
            onValueChange = { query = it },
            placeholder = "FILTER PROJECTS",
            modifier = Modifier.padding(horizontal = 18.dp),
        )
        Spacer(Modifier.height(12.dp))
        if (state.error != null) {
            ErrorStrip(state.error!!, onRetry = { viewModel.refreshHome() })
            Spacer(Modifier.height(8.dp))
        }
        LazyColumn(
            Modifier.fillMaxSize().padding(horizontal = 18.dp),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 26.dp),
        ) {
            if (filtered.isEmpty()) {
                item {
                    EmptyState(
                        Icons.Rounded.FolderOpen,
                        "No projects",
                        "Projects visible to this device come from the OCX host. Pair a host or adjust the remote project policy.",
                        action = { OcxPrimaryButton("Pair computer", onClick = onAddComputer) },
                    )
                }
            }
            items(filtered, key = { it.id }) { project ->
                ProjectRow(project, onClick = { onOpenProject(project.id) })
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}

@Composable
fun ProjectDetailScreen(
    viewModel: OcxViewModel,
    projectId: String,
    onBack: () -> Unit,
    onOpenSession: (String, String) -> Unit,
    onFiles: (String) -> Unit,
    onDiff: (String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val project = state.projects.firstOrNull { it.id == projectId }
    var search by remember { mutableStateOf("") }
    var showNew by remember { mutableStateOf(false) }
    var newTitle by remember { mutableStateOf("") }
    var worktrees by remember { mutableStateOf<List<String>>(emptyList()) }
    var creating by remember { mutableStateOf(false) }
    var createError by remember { mutableStateOf<String?>(null) }
    var renameTarget by remember { mutableStateOf<SessionDto?>(null) }
    LaunchedEffect(search) {
        kotlinx.coroutines.delay(250)
        viewModel.loadSessions(projectId, search.ifBlank { null })
    }
    LaunchedEffect(projectId) { worktrees = viewModel.worktrees(projectId) }
    val sessions = (state.sessions[projectId] ?: state.recentSessions.filter { it.first.id == projectId }.map { it.second })
        .filter { search.isBlank() || it.displayTitle.contains(search, true) }

    Column(Modifier.fillMaxSize()) {
        OcxTopBar(project?.displayName ?: "Project", subtitle = project?.directory, onBack = onBack, actions = {
            Text(
                "New",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.clickable { showNew = true }.padding(6.dp),
            )
        })
        Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                project?.vcs?.let { StatusPill(it.uppercase(), Tone.Neutral) }
                StatusPill("${sessions.size} SESSIONS", Tone.Accent)
                if (worktrees.isNotEmpty()) StatusPill("${worktrees.size} WORKTREES", Tone.Neutral)
            }
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                androidx.compose.material3.OutlinedButton(
                    onClick = { onFiles(projectId) },
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.weight(1f),
                ) { Text("Files", style = MaterialTheme.typography.labelLarge) }
                androidx.compose.material3.OutlinedButton(
                    onClick = { onDiff(projectId) },
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.weight(1f),
                ) { Text("Changes", style = MaterialTheme.typography.labelLarge) }
            }
            if (worktrees.isNotEmpty()) {
                Spacer(Modifier.height(10.dp))
                Text("Worktrees", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(4.dp))
                worktrees.take(3).forEach { tree ->
                    Text(
                        tree,
                        fontFamily = FontFamily.Monospace,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                    )
                }
            }
        }
        if (state.error != null) {
            ErrorStrip(state.error!!, onRetry = { viewModel.refreshHome() })
        }
        Spacer(Modifier.height(12.dp))
        TerminalSearchField(
            value = search,
            onValueChange = { search = it },
            placeholder = "SEARCH SESSIONS",
            modifier = Modifier.padding(horizontal = 18.dp),
        )
        Spacer(Modifier.height(8.dp))
        LazyColumn(
            Modifier.fillMaxSize().padding(horizontal = 18.dp),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 26.dp),
        ) {
            if (sessions.isEmpty()) {
                item {
                    EmptyState(
                        Icons.Rounded.FolderOpen,
                        if (search.isBlank()) "No sessions yet" else "No matching sessions",
                        "Start a session to use your real OCX environment from this phone.",
                        action = { OcxPrimaryButton("New session", onClick = { showNew = true }) },
                    )
                }
            }
            items(sessions, key = { it.id }) { session ->
                SessionRow(
                    project ?: ProjectDto(projectId, directory = projectId),
                    session,
                    onClick = { onOpenSession(projectId, session.id) },
                    onLongClick = { renameTarget = session },
                )
                Spacer(Modifier.height(7.dp))
            }
        }
    }
    renameTarget?.let { session ->
        RenameSessionDialog(
            currentTitle = session.displayTitle,
            onDismiss = { renameTarget = null },
            onSave = { title, done ->
                viewModel.renameSession(projectId, session.id, title, onDone = done)
            },
        )
    }
    if (showNew) {
        AlertDialog(
            onDismissRequest = { showNew = false },
            title = { Text("New session") },
            text = {
                Column {
                    Text("Use the project's default agent. You can switch agent and model from the chat.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(12.dp))
                    TerminalField(
                        label = "Title (optional)",
                        value = newTitle,
                        onValueChange = { newTitle = it },
                        placeholder = "SESSION TITLE",
                    )
                    if (createError != null) {
                        Spacer(Modifier.height(8.dp))
                        Text(createError!!, style = MaterialTheme.typography.bodyMedium, color = OcxError)
                    }
                }
            },
            confirmButton = {
                TextButton(
                    enabled = !creating,
                    onClick = {
                        creating = true
                        createError = null
                        viewModel.createSession(
                            projectId,
                            newTitle.ifBlank { null },
                            null,
                            null,
                            onCreated = { sessionId ->
                                creating = false
                                showNew = false
                                newTitle = ""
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
            dismissButton = { TextButton(enabled = !creating, onClick = { showNew = false; createError = null }) { Text("Cancel") } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(8.dp),
        )
    }
}
