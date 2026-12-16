package dev.ocx.remote.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Computer
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.PairingApi
import dev.ocx.remote.data.PairingPayload
import dev.ocx.remote.data.PairingStage
import dev.ocx.remote.data.RemoteApi
import dev.ocx.remote.ui.components.OcxCard
import dev.ocx.remote.ui.components.OcxPrimaryButton
import dev.ocx.remote.ui.components.OcxSecondaryButton
import dev.ocx.remote.ui.components.OcxTopBar
import dev.ocx.remote.ui.components.TerminalField
import dev.ocx.remote.ui.components.StatusPill
import dev.ocx.remote.ui.components.Tone
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxSuccess
import kotlinx.coroutines.launch

@Composable
fun PairingFlowScreen(viewModel: OcxViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var mode by remember { mutableStateOf(Mode.Choose) }
    var error by remember { mutableStateOf<String?>(null) }
    var scanner by remember { mutableStateOf(false) }
    var scannerError by remember { mutableStateOf<String?>(null) }
    val stage = state.pairing

    BackHandler(enabled = scanner) { scanner = false }

    LaunchedEffect(Unit) { viewModel.resetPairing() }

    if (scanner) {
        QrScannerScreen(
            onBack = { scanner = false },
            error = scannerError,
            onManual = { scanner = false; mode = Mode.Manual },
            onPayload = { raw ->
                runCatching { PairingPayload.parse(raw) }
                    .onSuccess { payload ->
                        scanner = false
                        scannerError = null
                        mode = Mode.Waiting
                        error = null
                        viewModel.pair(payload)
                    }
                    .onFailure {
                        scannerError = when {
                            raw.trim().startsWith("http://") || raw.trim().startsWith("https://") ->
                                "This is a legacy engine pairing link, not an OCX Remote code. Run `ocx remote pair` on the computer and scan that QR."
                            else -> it.message ?: "This QR code is not an OCX Remote pairing code."
                        }
                    }
            },
            onInvalid = { scannerError = it },
        )
        return
    }

    Column(Modifier.fillMaxSize()) {
        OcxTopBar("Add computer", onBack = {
            viewModel.resetPairing()
            onBack()
        })
        when (stage) {
            is PairingStage.Preparing, is PairingStage.WaitingForApproval, is PairingStage.Verifying -> {
                PairingProgress(stage)
            }
            is PairingStage.Failed -> {
                PairingFailure(stage.message, onRetry = {
                    viewModel.resetPairing()
                    mode = Mode.Choose
                })
            }
            is PairingStage.Connected -> {
                PairingSuccess(onContinue = onBack)
            }
            null -> {
                when (mode) {
                    Mode.Choose -> PairingChooser(
                        onScan = { scanner = true },
                        onManual = { mode = Mode.Manual },
                        error = error,
                    )
                    Mode.Manual -> ManualPairing(
                        onBack = { mode = Mode.Choose },
                        onSubmit = { payload ->
                            mode = Mode.Waiting
                            error = null
                            viewModel.pair(payload)
                        },
                        onError = { error = it },
                    )
                    Mode.Waiting -> Unit
                }
            }
        }
    }
}

private enum class Mode { Choose, Manual, Waiting }

@Composable
private fun PairingChooser(onScan: () -> Unit, onManual: () -> Unit, error: String?) {
    Column(Modifier.fillMaxSize().padding(horizontal = 22.dp).verticalScroll(rememberScrollState())) {
        Spacer(Modifier.height(20.dp))
        Text("Connect to your OCX host", style = MaterialTheme.typography.displaySmall)
        Spacer(Modifier.height(10.dp))
        Text(
            "Start `ocx remote pair` on the computer. The code expires in five minutes and can be used once.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (error != null) {
            Spacer(Modifier.height(14.dp))
            CardError(error)
        }
        Spacer(Modifier.height(26.dp))
        OcxCard(Modifier.fillMaxWidth(), onClick = onScan) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(44.dp).background(MaterialTheme.colorScheme.primary.copy(alpha = 0.10f), RoundedCornerShape(3.dp)),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Rounded.QrCodeScanner, null, tint = MaterialTheme.colorScheme.primary) }
                Spacer(Modifier.size(14.dp))
                Column(Modifier.weight(1f)) {
                    Text("Scan QR code", style = MaterialTheme.typography.titleMedium)
                    Text("Fastest and verifies the computer fingerprint", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                StatusPill("RECOMMENDED", Tone.Accent)
            }
        }
        Spacer(Modifier.height(12.dp))
        OcxCard(Modifier.fillMaxWidth(), onClick = onManual) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(44.dp).background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(3.dp)),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Rounded.Keyboard, null, tint = MaterialTheme.colorScheme.onSurfaceVariant) }
                Spacer(Modifier.size(14.dp))
                Column(Modifier.weight(1f)) {
                    Text("Enter address and code", style = MaterialTheme.typography.titleMedium)
                    Text("Use the fallback code printed by the host", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        Spacer(Modifier.height(26.dp))
        Text("The QR contains a single-use pairing code and the host's public fingerprint. It never contains a password or provider key.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(30.dp))
    }
}

@Composable
private fun ManualPairing(onBack: () -> Unit, onSubmit: (PairingPayload) -> Unit, onError: (String) -> Unit) {
    var address by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var fingerprint by remember { mutableStateOf("") }
    var localError by remember { mutableStateOf<String?>(null) }
    var testing by remember { mutableStateOf(false) }
    var testOk by remember { mutableStateOf(false) }
    var testMessage by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize().padding(horizontal = 22.dp).verticalScroll(rememberScrollState())) {
        Spacer(Modifier.height(18.dp))
        Text("Enter connection details", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text(
            "Paste the `ocx://pair?...` link printed by `ocx remote pair`, or enter the address and code. HTTPS works for tunnel addresses; plain HTTP is accepted for loopback, Tailscale, and private LAN addresses (10.x, 172.16-31.x, 192.168.x).",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(20.dp))
        PairField("Address", address, "https://ocx-abc.tailnet.ts.net", { address = it }, KeyboardType.Uri)
        Spacer(Modifier.height(12.dp))
        PairField("Pairing code", code, "ABCD-EFGH-JKLM", { code = it }, KeyboardType.Ascii, KeyboardCapitalization.Characters)
        Spacer(Modifier.height(12.dp))
        PairField("Fingerprint (optional)", fingerprint, "From the QR or host output", { fingerprint = it }, KeyboardType.Ascii)
        if (localError != null) {
            Spacer(Modifier.height(12.dp))
            CardError(localError!!)
        }
        if (testMessage != null) {
            Spacer(Modifier.height(12.dp))
            Text(
                testMessage!!,
                color = if (testOk) OcxSuccess else OcxError,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(3.dp)).padding(10.dp),
            )
        }
        Spacer(Modifier.height(16.dp))
        OcxSecondaryButton(
            if (testing) "Testing…" else "Test connection",
            Modifier.fillMaxWidth(),
            enabled = !testing,
            onClick = {
                val pasted = address.trim()
                val target = if (pasted.startsWith("ocx://")) {
                    runCatching { PairingPayload.parse(pasted).serverUrl }.getOrNull()
                } else {
                    pasted
                }
                if (target.isNullOrBlank()) {
                    localError = "Enter the host address or paste the pairing link first"
                    return@OcxSecondaryButton
                }
                scope.launch {
                    testing = true
                    localError = null
                    testMessage = null
                    runCatching {
                        val base = RemoteApi.validateBaseUrl(target.trimEnd('/')).toString().trimEnd('/')
                        PairingApi().health(base)
                    }.onSuccess { probe ->
                        testOk = true
                        testMessage = "Reachable: ${probe.health.name} · OCX ${probe.health.version} · ${probe.latencyMs} ms" +
                            (if (probe.health.pairing) "" else " · pairing disabled on host")
                    }.onFailure {
                        testOk = false
                        testMessage = it.message ?: "Connection failed"
                    }
                    testing = false
                }
            },
        )
        Spacer(Modifier.height(10.dp))
        OcxPrimaryButton("Continue", Modifier.fillMaxWidth(), onClick = {
            val pasted = address.trim()
            if (pasted.startsWith("ocx://")) {
                runCatching { PairingPayload.parse(pasted) }
                    .onSuccess { onSubmit(it); return@OcxPrimaryButton }
                    .onFailure {
                        localError = it.message ?: "Invalid pairing link"
                        return@OcxPrimaryButton
                    }
            }
            val clean = code.replace("-", "").replace(" ", "")
            if (address.isBlank() || clean.length != 12) {
                localError = "Enter the host address and the 12-character pairing code"
                return@OcxPrimaryButton
            }
            try {
                val base = RemoteApi.validateBaseUrl(address.trim().trimEnd('/')).toString().trimEnd('/')
                onSubmit(PairingPayload(base, clean, fingerprint.trim(), ""))
            } catch (error: Exception) {
                localError = error.message
                onError(error.message ?: "Invalid address")
            }
        })
        Spacer(Modifier.height(8.dp))
        OcxSecondaryButton("Back to scan", Modifier.fillMaxWidth(), onClick = onBack)
        Spacer(Modifier.height(30.dp))
    }
}

@Composable
private fun PairField(
    label: String,
    value: String,
    placeholder: String,
    onChange: (String) -> Unit,
    keyboard: KeyboardType,
    capitalization: KeyboardCapitalization = KeyboardCapitalization.None,
) {
    TerminalField(
        label = label,
        value = value,
        onValueChange = onChange,
        placeholder = placeholder,
        keyboardType = keyboard,
        capitalization = capitalization,
    )
}

@Composable
private fun PairingProgress(stage: PairingStage) {
    Column(
        Modifier.fillMaxSize().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(contentAlignment = Alignment.Center) {
            CircularProgressIndicator(Modifier.size(58.dp), color = MaterialTheme.colorScheme.primary, strokeWidth = 2.dp)
            Icon(Icons.Rounded.Computer, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.height(28.dp))
        Text(
            when (stage) {
                PairingStage.Preparing -> "Preparing secure pairing"
                PairingStage.WaitingForApproval -> "Approve this phone"
                else -> "Verifying computer identity"
            },
            style = MaterialTheme.typography.headlineMedium,
        )
        Spacer(Modifier.height(10.dp))
        Text(
            when (stage) {
                PairingStage.Preparing -> "Creating a device-bound key in Android Keystore."
                PairingStage.WaitingForApproval -> "Check the terminal on your computer and approve the device. This phone will continue automatically."
                else -> "Checking the signed pairing proof and pinned server key."
            },
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(26.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            StatusPill("SINGLE-USE CODE", Tone.Accent)
            Spacer(Modifier.size(8.dp))
            StatusPill("5 MIN", Tone.Neutral)
        }
    }
}

@Composable
private fun PairingFailure(message: String, onRetry: () -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            Modifier.size(54.dp).background(OcxError.copy(alpha = 0.1f), RoundedCornerShape(3.dp)),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Rounded.ErrorOutline, null, tint = OcxError) }
        Spacer(Modifier.height(20.dp))
        Text("Pairing did not complete", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text(message, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(22.dp))
        OcxPrimaryButton("Try again", Modifier.fillMaxWidth(), onClick = onRetry)
    }
}

@Composable
private fun PairingSuccess(onContinue: () -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            Modifier.size(58.dp).background(OcxSuccess.copy(alpha = 0.12f), RoundedCornerShape(3.dp)),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Rounded.CheckCircle, null, tint = OcxSuccess) }
        Spacer(Modifier.height(20.dp))
        Text("Computer connected", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Your real OCX sessions are ready.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(22.dp))
        OcxPrimaryButton("Open workspace", Modifier.fillMaxWidth(), onClick = onContinue)
    }
}

@Composable
private fun CardError(message: String) {
    Row(
        Modifier.fillMaxWidth().background(OcxError.copy(alpha = 0.1f), RoundedCornerShape(3.dp)).padding(11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Rounded.ErrorOutline, null, tint = OcxError, modifier = Modifier.size(16.dp))
        Spacer(Modifier.size(8.dp))
        Text(message, style = MaterialTheme.typography.bodyMedium, color = OcxError)
    }
}
