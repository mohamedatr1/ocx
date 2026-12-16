package dev.ocx.remote.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.ui.draw.rotate
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Computer
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.FileContentDto
import dev.ocx.remote.data.FileEntryDto
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.ErrorStrip
import dev.ocx.remote.ui.components.OcxCard
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalSearchField

@Composable
fun FilesScreen(viewModel: OcxViewModel, projectId: String, onBack: () -> Unit, onHostFiles: () -> Unit = {}) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val project = state.projects.firstOrNull { it.id == projectId }
    var path by remember { mutableStateOf("") }
    var entries by remember { mutableStateOf<List<FileEntryDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var selected by remember { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }

    LaunchedEffect(projectId, path) {
        loading = true
        error = null
        runCatching { viewModel.files(projectId, path) }
            .onSuccess { entries = it.sortedWith(compareByDescending<FileEntryDto> { e -> e.isDirectory }.thenBy { e -> e.displayName.lowercase() }) }
            .onFailure { error = it.message }
        loading = false
    }

    BackHandler(enabled = selected != null) { selected = null }
    if (selected != null) {
        FileViewer(
            projectId = projectId,
            path = selected!!,
            viewModel = viewModel,
            onBack = { selected = null },
        )
        return
    }

    Column(Modifier.fillMaxSize()) {
        OcxTopBar(project?.displayName ?: "Files", subtitle = path.ifBlank { project?.directory }, onBack = onBack, actions = {
            IconButton(onClick = onHostFiles) {
                Icon(Icons.Rounded.Computer, contentDescription = "Browse all computer files", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
            }
        })
        TerminalSearchField(
            value = query,
            onValueChange = { query = it },
            placeholder = "FILTER THIS DIRECTORY",
            modifier = Modifier.padding(horizontal = 18.dp),
        )
        if (error != null) {
            Spacer(Modifier.height(6.dp))
            ErrorStrip(error!!)
        }
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 10.dp)) {
            Text("/", color = MaterialTheme.colorScheme.onSurfaceVariant, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
            val segments = path.split("/").filter { it.isNotBlank() }
            var accumulated = ""
            segments.forEach { segment ->
                accumulated = if (accumulated.isBlank()) segment else "$accumulated/$segment"
                val target = accumulated
                Text(
                    "$segment/",
                    color = MaterialTheme.colorScheme.primary,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 12.sp,
                    modifier = Modifier.clickable { path = target }.padding(horizontal = 2.dp),
                )
            }
        }
        if (loading) {
            Row(Modifier.fillMaxWidth().padding(30.dp), horizontalArrangement = Arrangement.Center) {
                CircularProgressIndicator(Modifier.size(20.dp), color = MaterialTheme.colorScheme.primary, strokeWidth = 2.dp)
            }
        } else {
            val filtered = entries.filter { query.isBlank() || it.displayName.contains(query, true) }
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
                if (filtered.isEmpty()) {
                    item { EmptyState(Icons.Rounded.FolderOpen, "Empty folder", "No visible entries in this directory.") }
                }
                items(filtered, key = { it.path.ifBlank { it.displayName } }) { entry ->
                    FileRow(entry, onClick = {
                        if (entry.isDirectory) {
                            path = entry.path.trim('/').ifBlank { entry.displayName }
                        } else {
                            selected = entry.path.ifBlank { entry.displayName }
                        }
                    })
                }
            }
        }
    }
}

@Composable
internal fun FileRow(entry: FileEntryDto, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 10.dp, horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            if (entry.isDirectory) Icons.Rounded.Folder else Icons.Rounded.Description,
            null,
            tint = if (entry.isDirectory) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(18.dp),
        )
        Spacer(Modifier.width(10.dp))
        Text(entry.displayName, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        if (entry.isDirectory) Icon(Icons.Rounded.ArrowBack, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(14.dp).rotate(-90f))
    }
}

@Composable
internal fun FileViewer(projectId: String, path: String, viewModel: OcxViewModel, onBack: () -> Unit, host: Boolean = false) {
    var content by remember { mutableStateOf<FileContentDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    LaunchedEffect(projectId, path) {
        runCatching { if (host) viewModel.hostFile(projectId, path) else viewModel.file(projectId, path) }
            .onSuccess { content = it }
            .onFailure { error = it.message }
        loading = false
    }
    Column(Modifier.fillMaxSize()) {
        OcxTopBar(path.substringAfterLast('/'), subtitle = path, onBack = onBack)
        when {
            loading -> Row(Modifier.fillMaxWidth().padding(30.dp), horizontalArrangement = Arrangement.Center) {
                CircularProgressIndicator(Modifier.size(20.dp), color = MaterialTheme.colorScheme.primary, strokeWidth = 2.dp)
            }
            error != null -> ErrorStrip(error!!)
            content != null && content!!.encoding == "base64" -> {
                EmptyState(Icons.Rounded.Image, "Binary preview unavailable", "This file is binary or too large for a text preview. Open it in your desktop editor.")
            }
            content != null -> {
                val lines = content!!.content.lines()
                LazyColumn(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color(0xFF0C0C0A))) {
                    items(lines.size) { index ->
                        Row(Modifier.fillMaxWidth()) {
                            Text(
                                "${index + 1}",
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp,
                                modifier = Modifier.width(46.dp).padding(end = 8.dp),
                                textAlign = androidx.compose.ui.text.style.TextAlign.End,
                            )
                            Text(
                                lines[index].ifEmpty { " " },
                                color = MaterialTheme.colorScheme.onSurface,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.sp,
                                lineHeight = 17.sp,
                                softWrap = false,
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                            )
                        }
                    }
                }
            }
        }
    }
}
