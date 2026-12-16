package dev.ocx.remote.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Computer
import androidx.compose.material.icons.rounded.CreateNewFolder
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.FileEntryDto
import dev.ocx.remote.data.HostRootDto
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.ErrorStrip
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalField
import dev.ocx.remote.ui.components.TerminalSearchField
import dev.ocx.remote.ui.theme.OcxError
import kotlinx.coroutines.launch

@Composable
fun HostFilesScreen(viewModel: OcxViewModel, projectId: String, onBack: () -> Unit, onOpenSession: (String, String) -> Unit) {
    var roots by remember { mutableStateOf<List<HostRootDto>>(emptyList()) }
    var path by remember { mutableStateOf("") }
    var entries by remember { mutableStateOf<List<FileEntryDto>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var selected by remember { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }
    var refresh by remember { mutableIntStateOf(0) }
    var newFolder by remember { mutableStateOf(false) }
    var folderName by remember { mutableStateOf("") }
    var getValue by remember { mutableStateOf(false) }
    var newSession by remember { mutableStateOf(false) }
    var sessionTitle by remember { mutableStateOf("") }
    var creatingSession by remember { mutableStateOf(false) }
    var createError by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(projectId, refresh) {
        runCatching { viewModel.hostRoots(projectId) }
            .onSuccess { result ->
                roots = result.roots
                error = null
                if (path.isBlank()) path = roots.firstOrNull()?.path.orEmpty()
            }
            .onFailure { error = it.message }
    }

    LaunchedEffect(projectId, path, refresh) {
        if (path.isBlank()) {
            entries = emptyList()
            loading = false
            return@LaunchedEffect
        }
        loading = true
        error = null
        runCatching { viewModel.hostFiles(projectId, path) }
            .onSuccess { entries = it.sortedWith(compareByDescending<FileEntryDto> { e -> e.isDirectory }.thenBy { e -> e.displayName.lowercase() }) }
            .onFailure { error = it.message }
        loading = false
    }

    if (selected != null) {
        FileViewer(projectId, selected!!, viewModel, onBack = { selected = null }, host = true)
        return
    }

    BackHandler(enabled = path.isNotBlank() && roots.none { sameHostPath(it.path, path) }) {
        path = parentHostPath(path)
    }

    Column(Modifier.fillMaxSize()) {
        OcxTopBar(
            "Computer files",
            subtitle = path.ifBlank { "All accessible disks" },
            onBack = onBack,
            actions = {
                IconButton(
                    onClick = {
                        sessionTitle = path.trimEnd('/', '\\').substringAfterLast('/').substringAfterLast('\\')
                        createError = null
                        newSession = true
                    },
                    enabled = path.isNotBlank(),
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = "New session in this folder", tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(21.dp))
                }
                IconButton(onClick = { newFolder = true }, enabled = path.isNotBlank()) {
                    Icon(Icons.Rounded.CreateNewFolder, contentDescription = "New folder", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
                }
            },
        )
        if (roots.size > 1) {
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                roots.forEach { root ->
                    Text(
                        root.label.ifBlank { root.path },
                        style = MaterialTheme.typography.labelLarge,
                        color = if (sameHostPath(root.path, path)) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.clickable { path = root.path }.padding(horizontal = 5.dp, vertical = 4.dp),
                    )
                }
            }
        }
        TerminalSearchField(
            value = query,
            onValueChange = { query = it },
            placeholder = "SEARCH THIS FOLDER",
            modifier = Modifier.padding(horizontal = 18.dp),
        )
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (path.isNotBlank() && roots.none { sameHostPath(it.path, path) }) {
                IconButton(onClick = { path = parentHostPath(path) }, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Rounded.ArrowUpward, contentDescription = "Parent folder", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(17.dp))
                }
                Spacer(Modifier.width(4.dp))
            }
            Text(path, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (error != null) {
            Spacer(Modifier.height(6.dp))
            ErrorStrip(error!!)
        }
        if (loading) {
            Row(Modifier.fillMaxWidth().padding(30.dp), horizontalArrangement = Arrangement.Center) {
                CircularProgressIndicator(Modifier.size(20.dp), color = MaterialTheme.colorScheme.primary, strokeWidth = 2.dp)
            }
        } else {
            val filtered = entries.filter { query.isBlank() || it.displayName.contains(query, true) }
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
                if (filtered.isEmpty()) {
                    item {
                        EmptyState(
                            if (roots.isEmpty()) Icons.Rounded.Computer else Icons.Rounded.FolderOpen,
                            if (roots.isEmpty()) "Host files unavailable" else "Empty folder",
                            if (roots.isEmpty()) "Enable host filesystem access on the computer, then retry." else "No visible entries in this directory.",
                        )
                    }
                }
                items(filtered, key = { it.path }) { entry ->
                    FileRow(entry, onClick = {
                        if (entry.isDirectory) path = entry.path else selected = entry.path
                    })
                }
            }
        }
    }

    if (newFolder) {
        AlertDialog(
            onDismissRequest = { newFolder = false },
            title = { Text("New folder") },
            text = {
                Column {
                    Text("Create a folder inside the current computer directory.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(10.dp))
                    TerminalField(
                        label = "Folder name",
                        value = folderName,
                        onValueChange = { folderName = it },
                        placeholder = "New folder",
                    )
                }
            },
            confirmButton = {
                TextButton(
                    enabled = folderName.isNotBlank() && !getValue,
                    onClick = {
                        getValue = true
                        scope.launch {
                            runCatching { viewModel.createHostFolder(projectId, path, folderName.trim()) }
                                .onSuccess {
                                    folderName = ""
                                    newFolder = false
                                    refresh++
                                }
                                .onFailure { error = it.message }
                            getValue = false
                        }
                    },
                ) { Text("Create", color = MaterialTheme.colorScheme.primary) }
            },
            dismissButton = { TextButton(onClick = { newFolder = false }) { Text("Cancel", color = MaterialTheme.colorScheme.onSurfaceVariant) } },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp),
        )
    }

    if (newSession) {
        AlertDialog(
            onDismissRequest = { if (!creatingSession) { newSession = false; createError = null } },
            title = { Text("New session here") },
            text = {
                Column {
                    Text(path, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Spacer(Modifier.height(10.dp))
                    Text("The session runs in this host folder. You can switch agent and model from chat.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(12.dp))
                    TerminalField(
                        label = "Title (optional)",
                        value = sessionTitle,
                        onValueChange = { sessionTitle = it },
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
                    enabled = !creatingSession && path.isNotBlank(),
                    onClick = {
                        creatingSession = true
                        createError = null
                        viewModel.createSessionInDirectory(
                            projectId = projectId,
                            directory = path,
                            title = sessionTitle.ifBlank { null },
                            onCreated = { session ->
                                creatingSession = false
                                newSession = false
                                sessionTitle = ""
                                onOpenSession(session.projectID, session.id)
                            },
                            onFailed = { message ->
                                creatingSession = false
                                createError = message
                            },
                        )
                    },
                ) { Text(if (creatingSession) "Creating..." else "Create", color = MaterialTheme.colorScheme.primary) }
            },
            dismissButton = {
                TextButton(
                    enabled = !creatingSession,
                    onClick = { newSession = false; createError = null },
                ) { Text("Cancel", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            },
            containerColor = MaterialTheme.colorScheme.surface,
            shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp),
        )
    }
}

private fun sameHostPath(a: String, b: String): Boolean =
    a.replace('\\', '/').trimEnd('/').equals(b.replace('\\', '/').trimEnd('/'), ignoreCase = true)

private fun parentHostPath(value: String): String {
    val separator = if (value.contains('\\')) '\\' else '/'
    val trimmed = value.trimEnd(separator)
    if (trimmed.length == 2 && trimmed[1] == ':') return trimmed + separator
    val index = trimmed.lastIndexOf(separator)
    if (index < 0) return value
    if (index == 2 && trimmed[1] == ':') return trimmed.substring(0, 3)
    return trimmed.substring(0, index)
}
