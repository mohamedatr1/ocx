package dev.ocx.remote.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.FlashOff
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import dev.ocx.remote.ui.components.OcxPrimaryButton
import dev.ocx.remote.ui.theme.OcxError
import java.util.concurrent.Executors

@Composable
fun QrScannerScreen(
    onBack: () -> Unit,
    onPayload: (String) -> Unit,
    onInvalid: (String) -> Unit,
    error: String? = null,
    onManual: () -> Unit = {},
) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    var permission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        permission = granted
    }
    LaunchedEffect(Unit) {
        if (!permission) launcher.launch(Manifest.permission.CAMERA)
    }
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (permission) {
            CameraScanner(onPayload = onPayload, onInvalid = onInvalid)
        } else {
            Column(
                Modifier.fillMaxSize().padding(32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Icon(Icons.Rounded.QrCodeScanner, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(42.dp))
                Spacer(Modifier.height(16.dp))
                Text("Camera access is required to scan the pairing code.", color = Color.White)
                Spacer(Modifier.height(18.dp))
                OcxPrimaryButton("Allow camera", onClick = { launcher.launch(Manifest.permission.CAMERA) })
            }
        }
        Row(
            Modifier.fillMaxWidth().padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.Rounded.Close, contentDescription = "Close scanner", tint = Color.White)
            }
            Spacer(Modifier.weight(1f))
            Text("SCAN PAIRING CODE", color = Color.White.copy(alpha = 0.75f), style = MaterialTheme.typography.labelSmall)
        }
        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (error != null) {
                Text(
                    error,
                    color = OcxError,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.fillMaxWidth().background(Color.Black.copy(alpha = 0.8f), RoundedCornerShape(3.dp)).padding(10.dp),
                )
                Spacer(Modifier.height(8.dp))
            }
            Text(
                "Scan the QR code shown by `ocx remote pair` on your computer.",
                color = Color.White.copy(alpha = 0.8f),
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.background(Color.Black.copy(alpha = 0.55f), RoundedCornerShape(3.dp)).padding(10.dp),
            )
            Spacer(Modifier.height(8.dp))
            Text(
                "[ ENTER ADDRESS AND CODE MANUALLY ]",
                color = MaterialTheme.colorScheme.primary,
                style = MaterialTheme.typography.labelSmall,
                modifier = Modifier.clickable(onClick = onManual).background(Color.Black.copy(alpha = 0.7f), RoundedCornerShape(3.dp)).padding(horizontal = 10.dp, vertical = 7.dp),
            )
        }
    }
}

@OptIn(androidx.camera.core.ExperimentalGetImage::class)
@Composable
private fun CameraScanner(onPayload: (String) -> Unit, onInvalid: (String) -> Unit) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val previewView = remember {
        PreviewView(context).apply {
            scaleType = PreviewView.ScaleType.FILL_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
    }
    val handler = remember { Handler(Looper.getMainLooper()) }
    var torch by remember { mutableStateOf(false) }
    var camera by remember { mutableStateOf<androidx.camera.core.Camera?>(null) }
    var handled by remember { mutableStateOf(false) }
    val scanner = remember {
        BarcodeScanning.getClient(
            BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build(),
        )
    }
    val executor = remember { Executors.newSingleThreadExecutor() }

    DisposableEffect(lifecycleOwner) {
        val providerFuture = ProcessCameraProvider.getInstance(context)
        providerFuture.addListener({
            val provider = providerFuture.get()
            val preview = Preview.Builder().build().also { it.surfaceProvider = previewView.surfaceProvider }
            val analysis = ImageAnalysis.Builder()
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build()
            analysis.setAnalyzer(executor) { image ->
                if (handled) {
                    image.close()
                    return@setAnalyzer
                }
                val media = image.image
                if (media == null) {
                    image.close()
                    return@setAnalyzer
                }
                val input = InputImage.fromMediaImage(media, image.imageInfo.rotationDegrees)
                scanner.process(input)
                    .addOnSuccessListener { barcodes ->
                        val raw = barcodes.firstOrNull()?.rawValue
                        if (!handled && !raw.isNullOrBlank()) {
                            handled = true
                            ContextCompat.getMainExecutor(context).execute {
                                onPayload(raw)
                                // A rejected code must not freeze the analyzer. Allow
                                // the next frame to detect a replacement QR code.
                                handler.postDelayed({ handled = false }, 1500)
                            }
                        }
                    }
                    .addOnFailureListener { error -> if (!handled) onInvalid(error.message ?: "Could not read the QR code") }
                    .addOnCompleteListener { image.close() }
            }
            runCatching {
                provider.unbindAll()
                camera = provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
            }.onFailure { error -> onInvalid(error.message ?: "Camera unavailable") }
        }, ContextCompat.getMainExecutor(context))
        onDispose {
            handler.removeCallbacksAndMessages(null)
            runCatching { providerFuture.get().unbindAll() }
            scanner.close()
            executor.shutdown()
        }
    }

    Box(Modifier.fillMaxSize()) {
        AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
        Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.48f)))
        ScanFrame()
        Row(
            Modifier.fillMaxSize().padding(20.dp),
            horizontalArrangement = Arrangement.End,
            verticalAlignment = Alignment.Top,
        ) {
            IconButton(onClick = {
                torch = !torch
                camera?.cameraControl?.enableTorch(torch)
            }) {
                Icon(if (torch) Icons.Rounded.FlashOn else Icons.Rounded.FlashOff, "Toggle torch", tint = Color.White)
            }
        }
    }
}

@Composable
private fun ScanFrame() {
    val transition = rememberInfiniteTransition(label = "scan")
    val progress by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(2200, easing = LinearEasing), RepeatMode.Restart),
        label = "scan-line",
    )
    val scanColor = MaterialTheme.colorScheme.primary
    Canvas(Modifier.fillMaxSize().padding(horizontal = 42.dp, vertical = 150.dp)) {
        val side = minOf(size.width, size.height) * 0.72f
        val left = (size.width - side) / 2f
        val top = (size.height - side) / 2f
        val corner = side * 0.15f
        val stroke = 3.dp.toPx()
        drawLine(scanColor, Offset(left, top), Offset(left + corner, top), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left, top), Offset(left, top + corner), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left + side, top), Offset(left + side - corner, top), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left + side, top), Offset(left + side, top + corner), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left, top + side), Offset(left + corner, top + side), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left, top + side), Offset(left, top + side - corner), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left + side, top + side), Offset(left + side - corner, top + side), stroke, StrokeCap.Round)
        drawLine(scanColor, Offset(left + side, top + side), Offset(left + side, top + side - corner), stroke, StrokeCap.Round)
        drawRect(
            Color.White.copy(alpha = 0.08f),
            topLeft = Offset(left, top),
            size = androidx.compose.ui.geometry.Size(side, side),
            style = Stroke(1.dp.toPx()),
        )
        val y = top + 18.dp.toPx() + (side - 36.dp.toPx()) * progress
        drawLine(
            scanColor.copy(alpha = 0.9f),
            Offset(left + 8.dp.toPx(), y),
            Offset(left + side - 8.dp.toPx(), y),
            1.5.dp.toPx(),
        )
    }
}
