package dev.ocx.remote.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.ocx.remote.ui.components.HairlineRule
import dev.ocx.remote.ui.components.OcxPrimaryButton
import dev.ocx.remote.ui.components.TerminalPanel
import dev.ocx.remote.ui.theme.OcxMono

@Composable
fun OnboardingScreen(onAddComputer: () -> Unit) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp),
    ) {
        Spacer(Modifier.height(22.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                Modifier.size(28.dp).border(1.dp, MaterialTheme.colorScheme.onBackground, RoundedCornerShape(2.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text("O", color = MaterialTheme.colorScheme.onBackground, fontWeight = FontWeight.SemiBold, fontFamily = OcxMono, fontSize = 14.sp)
            }
            Spacer(Modifier.width(10.dp))
            Text("OCX", style = MaterialTheme.typography.labelLarge, letterSpacing = 2.sp)
            Text("  /  REMOTE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.weight(1f))
            Text("ANDROID 01", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, letterSpacing = 1.sp)
        }
        Spacer(Modifier.height(42.dp))
        Text("REMOTE CONTROL  /  LOCAL EXECUTION", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, letterSpacing = 1.4.sp)
        Spacer(Modifier.height(13.dp))
        Text(
            "Control the machine\nthat does the work.",
            style = MaterialTheme.typography.displaySmall,
            color = MaterialTheme.colorScheme.onBackground,
        )
        Spacer(Modifier.height(14.dp))
        Text(
            "A signed Android console for the OCX sessions running on your own computer. Tools execute on the host. The phone directs and observes.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(26.dp))
        TerminalPanel("session plane") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                RouteLine("HOST", "your workstation + OCX service")
                RouteLine("ROUTE", "private tailnet  /  blind TLS tunnel")
                RouteLine("PHONE", "signed device key, no server password")
                RouteLine("BOUNDARY", "only the companion is reachable")
            }
        }
        Spacer(Modifier.height(22.dp))
        OcxPrimaryButton("Pair a computer", Modifier.fillMaxWidth(), onClick = onAddComputer)
        Spacer(Modifier.height(9.dp))
        Text(
            "The host prints a single-use QR code with `ocx remote pair`.",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(34.dp))
        Column {
            SecurityRule("01", "DEVICE KEY", "An ECDSA P-256 private key is generated inside Android Keystore and never exported.")
            SecurityRule("02", "NO OPEN PORT", "The engine server is never published. The companion authorizes each signed request.")
            SecurityRule("03", "REAL SESSION", "Continue the same sessions, tool calls and diffs you use at the desk.")
        }
        Spacer(Modifier.height(34.dp))
        HairlineRule()
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("OCX REMOTE 1.0.0-rc.1", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.weight(1f))
            Text("OPENCODE 2.6.7", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(26.dp))
    }
}

@Composable
private fun RouteLine(key: String, value: String) {
    Row(verticalAlignment = Alignment.Top) {
        Text(key.padEnd(10), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.width(82.dp))
        Text(value, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurface, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
    }
}

@Composable
private fun SecurityRule(index: String, title: String, body: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
        Text(index, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.width(28.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onBackground, letterSpacing = 0.8.sp)
            Spacer(Modifier.height(3.dp))
            Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
    HairlineRule()
}
