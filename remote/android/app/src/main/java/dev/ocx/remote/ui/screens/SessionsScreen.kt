package dev.ocx.remote.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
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
import dev.ocx.remote.ui.components.EmptyState
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalSearchField
import dev.ocx.remote.ui.theme.OcxMuted

@Composable
fun SessionsScreen(viewModel: OcxViewModel, onOpenSession: (String, String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var query by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { viewModel.refreshHome() }
    val sessions = state.recentSessions.filter { (_, session) ->
        query.isBlank() || session.displayTitle.contains(query, true)
    }
    Column(Modifier.fillMaxSize()) {
        OcxTopBar("Sessions", subtitle = "Across your visible projects")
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
                    SessionRow(project, session, onClick = { onOpenSession(project.id, session.id) })
                    Spacer(Modifier.height(7.dp))
                }
            }
        }
    }
}
