package dev.ocx.remote

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.data.AppVisibility
import dev.ocx.remote.data.chatDeepLink
import dev.ocx.remote.ui.navigation.OcxApp
import dev.ocx.remote.ui.theme.OcxTheme

class MainActivity : ComponentActivity() {
    private val viewModel: OcxViewModel by viewModels()
    private var deepLink by mutableStateOf<Pair<String, String>?>(null)
    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // Without this, Android 13+ silently drops every notification.
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            val prefs = getSharedPreferences("ocx-main", MODE_PRIVATE)
            if (!prefs.getBoolean("notif_asked", false)) {
                prefs.edit().putBoolean("notif_asked", true).apply()
                notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
        deepLink = readDeepLink(intent)
        setContent {
            val themeMode by viewModel.themeMode.collectAsStateWithLifecycle()
            OcxTheme(themeMode) {
                OcxApp(viewModel, deepLink, onConsumeDeepLink = { deepLink = null })
            }
        }
    }

    override fun onStart() {
        super.onStart()
        AppVisibility.foreground = true
        // Opening the app surfaces pending approvals and session state in the
        // UI; clear stale local alerts so resolved approvals cannot linger.
        runCatching { NotificationManagerCompat.from(this).cancelAll() }
        viewModel.connect()
    }

    override fun onStop() {
        AppVisibility.foreground = false
        super.onStop()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        deepLink = readDeepLink(intent)
    }

    private fun readDeepLink(intent: Intent?): Pair<String, String>? {
        // Only accept safe identifier shapes from extras; the launcher activity
        // is exported, so arbitrary apps can otherwise inject route segments.
        return chatDeepLink(intent?.getStringExtra("projectId"), intent?.getStringExtra("sessionId"))
    }
}
