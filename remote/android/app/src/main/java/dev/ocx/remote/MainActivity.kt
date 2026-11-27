package dev.ocx.remote

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.ocx.remote.data.AppVisibility
import dev.ocx.remote.ui.navigation.OcxApp
import dev.ocx.remote.ui.theme.OcxTheme

class MainActivity : ComponentActivity() {
    private val viewModel: OcxViewModel by viewModels()
    private var deepLink by mutableStateOf<Pair<String, String>?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        deepLink = readDeepLink(intent)
        setContent {
            val dark by viewModel.darkTheme.collectAsStateWithLifecycle()
            OcxTheme(darkTheme = dark) {
                OcxApp(viewModel, deepLink, onConsumeDeepLink = { deepLink = null })
            }
        }
    }

    override fun onStart() {
        super.onStart()
        AppVisibility.foreground = true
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
        val projectId = intent?.getStringExtra("projectId")
        val sessionId = intent?.getStringExtra("sessionId")
        return if (!projectId.isNullOrBlank() && !sessionId.isNullOrBlank()) projectId to sessionId else null
    }
}
