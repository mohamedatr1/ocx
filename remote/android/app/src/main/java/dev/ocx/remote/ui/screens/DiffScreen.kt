package dev.ocx.remote.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Difference
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.DiffFileDto
import dev.ocx.remote.ui.components.DiffFileCard
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.ErrorStrip
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.theme.OcxAccent
import dev.ocx.remote.ui.theme.OcxMuted

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DiffScreen(
    viewModel: OcxViewModel,
    projectId: String,
    sessionId: String?,
    onBack: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val project = state.projects.firstOrNull { it.id == projectId }
    var tab by remember { mutableStateOf(if (sessionId != null) 1 else 0) }
    var files by remember { mutableStateOf<List<DiffFileDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(projectId, sessionId, tab) {
        loading = true
        error = null
        runCatching {
            if (tab == 1 && sessionId != null) viewModel.sessionDiff(projectId, sessionId)
            else viewModel.gitDiff(projectId, "working")
        }.onSuccess { files = it }.onFailure { error = it.message }
        loading = false
    }
    Column(Modifier.fillMaxSize()) {
        OcxTopBar("Review changes", subtitle = project?.displayName, onBack = onBack)
        if (sessionId != null) {
            TabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.background) {
                Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("Working tree") })
                Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("This session") })
            }
        }
        when {
            loading -> Row(Modifier.fillMaxWidth().padding(30.dp), horizontalArrangement = Arrangement.Center) {
                CircularProgressIndicator(Modifier.size(20.dp), color = OcxAccent, strokeWidth = 2.dp)
            }
            error != null -> ErrorStrip(error!!)
            files.isEmpty() -> EmptyState(
                Icons.Rounded.Difference,
                "No changes",
                if (tab == 1) "This session has not recorded file changes yet." else "The working tree is clean or the repository is unavailable.",
            )
            else -> {
                val additions = files.sumOf { it.additions }
                val deletions = files.sumOf { it.deletions }
                Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("${files.size} files", style = MaterialTheme.typography.labelLarge)
                    Spacer(Modifier.weight(1f))
                    Text("+$additions", color = dev.ocx.remote.ui.theme.OcxSuccess, style = MaterialTheme.typography.labelLarge)
                    Text("  -$deletions", color = dev.ocx.remote.ui.theme.OcxError, style = MaterialTheme.typography.labelLarge)
                }
                LazyColumn(
                    Modifier.fillMaxSize().padding(horizontal = 14.dp),
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(7.dp),
                ) {
                    items(files, key = { it.file }) { file -> DiffFileCard(file) }
                }
            }
        }
    }
}
