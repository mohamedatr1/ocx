package dev.ocx.remote.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Computer
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.BuildConfig
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.ConnectionStatus
import dev.ocx.remote.data.NotificationPreferences
import dev.ocx.remote.ui.components.OcxCard
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.StatusPill
import dev.ocx.remote.ui.components.Tone
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxThemeMode
import dev.ocx.remote.ui.theme.OcxSuccess
import dev.ocx.remote.ui.theme.OcxWarning

@Composable
fun SettingsScreen(
    viewModel: OcxViewModel,
    themeMode: OcxThemeMode = OcxThemeMode.SYSTEM,
    onThemeModeChange: (OcxThemeMode) -> Unit = {},
    onAddComputer: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val connections by viewModel.connections.collectAsStateWithLifecycle()
    val activeId by viewModel.activeId.collectAsStateWithLifecycle()
    val notifications by viewModel.notifications.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var confirmRemove by remember { mutableStateOf<String?>(null) }
    var diagnostics by remember { mutableStateOf(false) }
    var notificationsAllowed by remember {
        mutableStateOf(
            Build.VERSION.SDK_INT < 33 ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED,
        )
    }
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        notificationsAllowed = granted
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        OcxTopBar("Settings")
        Column(Modifier.padding(horizontal = 18.dp)) {
            Text("COMPUTERS", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            connections.forEach { connection ->
                OcxCard(
                    Modifier.fillMaxWidth().padding(bottom = 7.dp),
                    onClick = { viewModel.activate(connection.id) },
                    padding = 12,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("Host", style = MaterialTheme.typography.labelSmall, color = if (connection.id == activeId) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(connection.displayName, style = MaterialTheme.typography.titleMedium)
                            Text(connection.baseUrl.substringAfter("://"), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                            Text("device ${connection.deviceId.take(18)}", fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        if (connection.id == activeId) {
                            StatusPill("ACTIVE", Tone.Success)
                            Spacer(Modifier.width(5.dp))
                        }
                        androidx.compose.material3.IconButton(onClick = { confirmRemove = connection.id }) {
                            Icon(Icons.Rounded.DeleteOutline, "Remove", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
            OcxCard(Modifier.fillMaxWidth(), onClick = onAddComputer, padding = 12) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.Add, null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(10.dp))
                    Text("Add another computer", style = MaterialTheme.typography.titleMedium)
                }
            }
            Spacer(Modifier.height(22.dp))
            Text("CURRENT DEVICE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            OcxCard(Modifier.fillMaxWidth(), padding = 14) {
                Column {
                    InfoLine("Device", state.connection?.deviceName ?: "—")
                    InfoLine("Device ID", state.connection?.deviceId ?: "—")
                    InfoLine("Host identity", state.connection?.fingerprint?.take(24) ?: "—")
                    InfoLine("Scopes", state.connection?.scopes?.joinToString(", ") ?: "—")
                    InfoLine("Credential expires", state.connection?.expiresAt?.take(19)?.replace('T', ' ') ?: "—")
                    Spacer(Modifier.height(8.dp))
                    Text(
                        "Revoke this phone on the host with:\nocx remote devices revoke ${state.connection?.deviceId ?: "<id>"}",
                        fontFamily = FontFamily.Monospace,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (viewModel.encryptionWarning) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "Encrypted storage is unavailable on this device. Prompt drafts are not persisted and connection metadata is stored unencrypted until the device Keystore is repaired.",
                            style = MaterialTheme.typography.labelSmall,
                            color = OcxError,
                        )
                    }
                }
            }
            Spacer(Modifier.height(22.dp))
            Text("APPEARANCE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            OcxCard(Modifier.fillMaxWidth(), padding = 12) {
                Column {
                    ThemeModeRow("System", "Match your phone's appearance setting", themeMode == OcxThemeMode.SYSTEM) {
                        onThemeModeChange(OcxThemeMode.SYSTEM)
                    }
                    ThemeModeRow("Light", "Bright interface for daytime work", themeMode == OcxThemeMode.LIGHT) {
                        onThemeModeChange(OcxThemeMode.LIGHT)
                    }
                    ThemeModeRow("Dark", "Near-black console for sessions and review", themeMode == OcxThemeMode.DARK) {
                        onThemeModeChange(OcxThemeMode.DARK)
                    }
                }
            }
            Spacer(Modifier.height(22.dp))
            Text("NOTIFICATIONS", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            OcxCard(Modifier.fillMaxWidth(), padding = 12) {
                Column {
                    if (!notificationsAllowed) {
                        Row(Modifier.fillMaxWidth().clickable { permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }.padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Notifications, null, tint = OcxWarning)
                            Spacer(Modifier.width(9.dp))
                            Text("Allow Android notifications", style = MaterialTheme.typography.titleMedium, color = OcxWarning)
                        }
                    }
                    TerminalToggle("APPROVAL REQUIRED", notifications.approvals) { viewModel.setNotifications(notifications.copy(approvals = it)) }
                    TerminalToggle("SESSION COMPLETED", notifications.completed) { viewModel.setNotifications(notifications.copy(completed = it)) }
                    TerminalToggle("TASK FAILED", notifications.failures) { viewModel.setNotifications(notifications.copy(failures = it)) }
                    TerminalToggle("CONNECTION LOST", notifications.connection) { viewModel.setNotifications(notifications.copy(connection = it)) }
                    Text(
                        "Local notifications only: no push provider is used. Alerts are generated while the app process is alive and backgrounded; Android may stop the process, after which alerts stop until you reopen OCX Remote and pending approvals reappear under Needs attention.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(top = 7.dp),
                    )
                }
            }
            Spacer(Modifier.height(22.dp))
            Text("DIAGNOSTICS", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            OcxCard(Modifier.fillMaxWidth(), onClick = { diagnostics = !diagnostics }, padding = 12) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Refresh, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.width(9.dp))
                        Text("Connection and protocol", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        StatusPill(
                            when (state.status) {
                                ConnectionStatus.Online -> "ONLINE"
                                ConnectionStatus.Connecting -> "CONNECTING"
                                ConnectionStatus.Degraded -> "DEGRADED"
                                else -> "OFFLINE"
                            },
                            if (state.status == ConnectionStatus.Online) Tone.Success else Tone.Warning,
                        )
                    }
                    if (diagnostics) {
                        Spacer(Modifier.height(9.dp))
                        InfoLine("Endpoint", state.connection?.baseUrl ?: "—")
                        InfoLine("Upstream", state.health?.upstream ?: "—")
                        InfoLine("Protocol", state.health?.protocol?.toString() ?: "—")
                        InfoLine("Last sync", relativeTime(state.lastSync))
                        InfoLine("Projects", state.projects.size.toString())
                        state.error?.let { Text(it, color = OcxError, style = MaterialTheme.typography.bodyMedium) }
                    }
                }
            }
            Spacer(Modifier.height(22.dp))
            Text("ABOUT", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            OcxCard(Modifier.fillMaxWidth(), padding = 12) {
                Column {
                    InfoLine("OCX Remote", BuildConfig.VERSION_NAME)
                    InfoLine("Protocol", "OCX Remote 1")
                    InfoLine("Host requirement", "OCX 1.0.0-rc.1 / engine 2.4.3")
                    Spacer(Modifier.height(6.dp))
                    Text("Independent remote layer for OCX. The computer remains the execution host.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Spacer(Modifier.height(40.dp))
        }
    }
    if (confirmRemove != null) {
        AlertDialog(
            onDismissRequest = { confirmRemove = null },
            title = { Text("Remove this computer?") },
            text = { Text("The local Android Keystore key is deleted. The device entry remains on the host until you revoke it there with `ocx remote devices revoke <device-id>`.") },
            confirmButton = { TextButton(onClick = { viewModel.removeConnection(confirmRemove!!); confirmRemove = null }) { Text("Remove", color = OcxError) } },
            dismissButton = { TextButton(onClick = { confirmRemove = null }) { Text("Cancel") } },
            containerColor = MaterialTheme.colorScheme.surface,
        )
    }
}

@Composable
private fun Box(size: Int, content: @Composable () -> Unit) {
    androidx.compose.foundation.layout.Box(
        Modifier.size(size.dp).background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(3.dp)),
        contentAlignment = Alignment.Center,
    ) { content() }
}

@Composable
private fun InfoLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.width(120.dp))
        Text(value, style = MaterialTheme.typography.bodyMedium, fontFamily = FontFamily.Monospace, maxLines = 2)
    }
}

@Composable
private fun TerminalToggle(label: String, checked: Boolean, onChecked: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable { onChecked(!checked) }.padding(vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(if (checked) "[x]" else "[ ]", style = MaterialTheme.typography.labelLarge, color = if (checked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.width(9.dp))
        Text(label, style = MaterialTheme.typography.labelSmall, color = if (checked) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
        Text(if (checked) "ON" else "OFF", style = MaterialTheme.typography.labelSmall, color = if (checked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant)
    }
}


@Composable
private fun ThemeModeRow(title: String, subtitle: String, selected: Boolean, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (selected) {
            Icon(Icons.Rounded.Check, contentDescription = "Selected", tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
        }
    }
}
