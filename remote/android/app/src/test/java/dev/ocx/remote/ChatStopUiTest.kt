package dev.ocx.remote

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.hasText
import dev.ocx.remote.data.ChatState
import dev.ocx.remote.data.ConnectionStatus
import dev.ocx.remote.data.SessionDto
import dev.ocx.remote.data.TokenCacheDto
import dev.ocx.remote.data.TokenUsageDto
import dev.ocx.remote.ui.screens.ChatContent
import dev.ocx.remote.ui.theme.OcxTheme
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class ChatStopUiTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    private fun render(chat: ChatState, onStop: () -> Unit) {
        compose.setContent {
            OcxTheme {
                ChatContent(
                    chat = chat,
                    status = ConnectionStatus.Online,
                    projectName = "atlas-api",
                    sessionId = "ses_test",
                    onBack = {},
                    onFiles = {},
                    onDiff = {},
                    onRefresh = {},
                    onReconnect = {},
                    onDraft = {},
                    onSend = {},
                    onStop = onStop,
                    onReply = { _, _ -> },
                    onAgent = {},
                    onModel = {},
                )
            }
        }
    }

    private fun state(running: Boolean = false, syncing: Boolean = false) = ChatState(
        projectId = "project",
        sessionId = "ses_test",
        loading = false,
        running = running,
        syncing = syncing,
        session = SessionDto(
            id = "ses_test",
            projectID = "project",
            title = "Test session",
            tokens = TokenUsageDto(input = 1_000, output = 200, reasoning = 50, cache = TokenCacheDto(500, 100)),
            cost = 0.0123,
        ),
    )

    @Test
    fun stopIsHiddenWhenIdle() {
        render(state()) {}
        compose.onNodeWithText("Agent running").assertDoesNotExist()
        compose.onNodeWithText("STOP").assertDoesNotExist()
        compose.onNodeWithContentDescription("Stop").assertDoesNotExist()
    }

    @Test
    fun stopAppearsForBusySessionEvenIfRunningFlagIsStale() {
        var stopped = false
        val busy = state().copy(
            running = false,
            session = SessionDto(
                id = "ses_test",
                projectID = "project",
                outcome = "succeeded",
                time = kotlinx.serialization.json.buildJsonObject {
                    put("busy", kotlinx.serialization.json.JsonPrimitive(2000))
                    put("idle", kotlinx.serialization.json.JsonPrimitive(1000))
                },
            ),
        )
        render(busy) { stopped = true }
        compose.onNodeWithText("Agent running").assertExists()
        compose.onNodeWithText("STOP").assertExists().performClick()
        assertTrue(stopped)
    }

    @Test
    fun runningBarStopsTheAgent() {
        var stopped = false
        render(state(running = true)) { stopped = true }
        compose.onNodeWithText("Agent running").assertExists()
        compose.onNodeWithText("STOP").assertExists().performClick()
        assertTrue(stopped)
        compose.onNodeWithContentDescription("Stop").assertExists()
    }

    @Test
    fun reconnectSyncDoesNotShowRunningBar() {
        render(state(syncing = true)) {}
        compose.onNode(hasText("Agent running")).assertDoesNotExist()
    }

    @Test
    fun sessionHeaderShowsTokenUsage() {
        render(state()) {}
        compose.onNode(hasText("tok", substring = true)).assertExists()
    }
}
