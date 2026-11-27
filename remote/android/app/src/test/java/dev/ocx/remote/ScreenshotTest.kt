package dev.ocx.remote

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import dev.ocx.remote.data.AppState
import dev.ocx.remote.data.Approval
import dev.ocx.remote.data.ConnectionStatus
import dev.ocx.remote.data.ChatEntry
import dev.ocx.remote.data.ChatState
import dev.ocx.remote.data.DeliveryState
import dev.ocx.remote.data.ModelRefDto
import dev.ocx.remote.data.HealthDto
import dev.ocx.remote.data.ToolPart
import dev.ocx.remote.data.AgentOption
import dev.ocx.remote.data.ModelOption
import dev.ocx.remote.data.FormField
import dev.ocx.remote.data.FormOption
import dev.ocx.remote.data.QuestionForm
import dev.ocx.remote.data.ProjectDto
import dev.ocx.remote.data.SavedConnection
import dev.ocx.remote.data.SessionDto
import dev.ocx.remote.ui.screens.ChatContent
import dev.ocx.remote.ui.screens.HomeContent
import dev.ocx.remote.ui.screens.ModelAgentSheet
import dev.ocx.remote.ui.screens.SelectionSheet
import dev.ocx.remote.ui.screens.OnboardingScreen
import dev.ocx.remote.ui.theme.OcxTheme
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.io.FileOutputStream

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class ScreenshotTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    @Test
    fun onboarding() {
        render("onboarding") {
            OnboardingScreen(onAddComputer = {})
        }
    }

    @Test
    fun chat() {
        render("chat") {
            ChatContent(
                chat = sampleChat(),
                status = ConnectionStatus.Online,
                projectName = "atlas-api",
                sessionId = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
                onBack = {},
                onFiles = {},
                onDiff = {},
                onRefresh = {},
                onReconnect = {},
                onDraft = {},
                onSend = {},
                onStop = {},
                onReply = { _, _ -> },
                onAgent = {},
                onModel = {},
            )
        }
    }

    @Test
    fun chatEmptyState() {
        render("chat-empty") {
            ChatContent(
                chat = sampleChat().copy(messages = emptyList(), approvals = emptyList(), forms = emptyList(), draft = "/", running = false),
                status = ConnectionStatus.Online,
                projectName = "atlas-api",
                sessionId = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
                onBack = {},
                onFiles = {},
                onDiff = {},
                onRefresh = {},
                onReconnect = {},
                onDraft = {},
                onSend = {},
                onStop = {},
                onReply = { _, _ -> },
                onAgent = {},
                onModel = {},
            )
        }
    }

    @Test
    fun chatQuestion() {
        render("chat-question") {
            ChatContent(
                chat = sampleChat().copy(
                    messages = emptyList(),
                    approvals = emptyList(),
                    running = false,
                    draft = "",
                    forms = listOf(
                        QuestionForm(
                            id = "frm_demo",
                            sessionId = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
                            title = "How should the host run this test?",
                            description = "OCX needs one decision before the next tool call.",
                            fields = listOf(
                                FormField(
                                    key = "scope",
                                    type = "select",
                                    title = "Execution scope",
                                    required = true,
                                    options = listOf(
                                        FormOption("once", "Run once", "Execute this single test run"),
                                        FormOption("suite", "Run the suite", "Run every test in the project"),
                                    ),
                                ),
                                FormField(key = "notify", type = "boolean", title = "Notify me when it finishes"),
                            ),
                        ),
                    ),
                ),
                status = ConnectionStatus.Online,
                projectName = "atlas-api",
                sessionId = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
                onBack = {},
                onFiles = {},
                onDiff = {},
                onRefresh = {},
                onReconnect = {},
                onDraft = {},
                onSend = {},
                onStop = {},
                onReply = { _, _ -> },
                onAgent = {},
                onModel = {},
            )
        }
    }

    @Test
    fun sessionConfiguration() {
        render("session-config") {
            ModelAgentSheet(
                mode = SelectionSheet.Model,
                chat = sampleChat().copy(
                    agents = listOf(
                        AgentOption("build", "Build", "The default agent. Executes tools based on configured permissions."),
                        AgentOption("plan", "Plan", "Read-only agent for exploring the codebase and planning work."),
                        AgentOption("review", "Review", "Focused review agent for bugs and security."),
                    ),
                    models = listOf(
                        ModelOption("opencode", "seaglass-alpha-free", "Seaglass Alpha Free"),
                        ModelOption("openrouter", "anthropic/claude-sonnet-4", "Claude Sonnet 4"),
                        ModelOption("openrouter", "openai/gpt-5", "GPT-5"),
                    ),
                    selectedAgent = "build",
                    selectedModel = ModelRefDto("opencode", "seaglass-alpha-free"),
                ),
                onAgent = {},
                onModel = {},
            )
        }
    }

    @Test
    fun agentConfiguration() {
        render("agent-config") {
            ModelAgentSheet(
                mode = SelectionSheet.Agent,
                chat = sampleChat().copy(
                    agents = listOf(
                        AgentOption("build", "Build", "The default agent. Executes tools based on configured permissions."),
                        AgentOption("plan", "Plan", "Read-only agent for exploring the codebase and planning work."),
                        AgentOption("review", "Review", "Focused review agent for bugs and security."),
                    ),
                    models = listOf(ModelOption("opencode", "seaglass-alpha-free", "Seaglass Alpha Free")),
                    selectedAgent = "build",
                ),
                onAgent = {},
                onModel = {},
            )
        }
    }

    @Test
    fun home() {
        render("home") {
            HomeContent(
                state = sampleState(),
                onOpenProject = {},
                onOpenSession = { _, _ -> },
                onProjects = {},
                onActivity = {},
                onSettings = {},
                onRefresh = {},
                onReconnect = {},
            )
        }
    }

    private fun render(name: String, content: @Composable () -> Unit) {
        compose.setContent {
            OcxTheme {
                androidx.compose.foundation.layout.Box(
                    Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
                ) { content() }
            }
        }
        compose.mainClock.autoAdvance = false
        compose.mainClock.advanceTimeBy(1200)
        var bitmap: Bitmap? = null
        compose.activityRule.scenario.onActivity { activity ->
            val view = activity.window.decorView
            if (view.width <= 0 || view.height <= 0) {
                view.measure(
                    android.view.View.MeasureSpec.makeMeasureSpec(1080, android.view.View.MeasureSpec.EXACTLY),
                    android.view.View.MeasureSpec.makeMeasureSpec(2400, android.view.View.MeasureSpec.EXACTLY),
                )
                view.layout(0, 0, view.measuredWidth, view.measuredHeight)
            }
            val output = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
            view.draw(android.graphics.Canvas(output))
            bitmap = output
        }
        val directory = File(System.getProperty("user.dir"), "build/screenshots").apply { mkdirs() }
        FileOutputStream(File(directory, "$name.png")).use { bitmap!!.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun sampleChat(): ChatState {
        val now = System.currentTimeMillis()
        return ChatState(
            projectId = "a1b2c3d4e5f6",
            sessionId = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
            session = SessionDto(
                id = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
                projectID = "a1b2c3d4e5f6",
                title = "Harden the session retry path",
                agent = "build",
                time = buildJsonObject { put("updated", JsonPrimitive(now)) },
                status = "busy",
            ),
            messages = listOf(
                ChatEntry.User(
                    id = "msg_user",
                    createdAt = now - 120_000,
                    text = "The retry loop can resubmit a prompt after the stream drops. Make it idempotent and add a focused test.",
                    delivery = DeliveryState.Accepted,
                ),
                ChatEntry.Assistant(
                    id = "msg_assistant",
                    createdAt = now - 110_000,
                    text = "I found the duplicate path in `SessionInbox`. The client now sends a stable message ID; the host maps a conflict to an already-accepted result instead of enqueueing a second turn.\n\nI am running the focused test now.",
                    tools = listOf(
                        ToolPart(
                            id = "tool_1",
                            name = "bash",
                            status = "completed",
                            input = "bun test src/session/retry.test.ts",
                            output = "retry.test.ts:\n  ✓ keeps a stable message id across reconnect\n  ✓ rejects replayed nonce\n\n2 pass, 0 fail",
                        ),
                        ToolPart(
                            id = "tool_2",
                            name = "edit",
                            status = "running",
                            input = "src/session/inbox.ts",
                            output = "",
                        ),
                    ),
                    streaming = true,
                    agent = "build",
                    model = "anthropic/claude-sonnet",
                ),
            ),
            agents = emptyList(),
            models = emptyList(),
            selectedAgent = "build",
            selectedModel = null,
            draft = "",
            running = true,
            loading = false,
            lastSync = now,
        )
    }

    private fun sampleState(): AppState {
        val now = System.currentTimeMillis()
        val project = ProjectDto(
            id = "a1b2c3d4e5f6",
            name = "atlas-api",
            directory = "C:\\work\\atlas-api",
            vcs = "git",
            time = buildJsonObject { put("updated", JsonPrimitive(now)) },
        )
        val second = ProjectDto(
            id = "f6e5d4c3b2a1",
            name = "pocket-notes",
            directory = "C:\\work\\pocket-notes",
            vcs = "git",
        )
        val session = SessionDto(
            id = "ses_01J8Z8A2B4C6D8E0F2G4H6J8K0",
            projectID = project.id,
            title = "Harden the session retry path",
            time = buildJsonObject {
                put("created", JsonPrimitive(now - 35 * 60_000))
                put("updated", JsonPrimitive(now - 2 * 60_000))
            },
            status = "busy",
        )
        val idle = SessionDto(
            id = "ses_01J8Z7Y1A3C5E7G9J1L3N5P7R9",
            projectID = second.id,
            title = "Add encrypted draft persistence",
            time = buildJsonObject {
                put("created", JsonPrimitive(now - 3 * 3_600_000))
                put("updated", JsonPrimitive(now - 48 * 60_000))
            },
            outcome = "succeeded",
        )
        return AppState(
            connection = SavedConnection(
                id = "conn_demo",
                displayName = "STUDIO-MAC",
                baseUrl = "https://ocx-a1b2c3.tailnet.ts.net",
                fingerprint = "Qm9jQ2VydGlmaWVkU2VydmVy",
                serverPublicKey = "",
                deviceId = "dev_demo",
                deviceName = "Pixel 9 Pro",
                platform = "Android 16",
                scopes = listOf("projects", "sessions", "chat", "files", "diff", "approvals", "models"),
                createdAt = "2026-11-20T10:00:00Z",
            ),
            status = ConnectionStatus.Online,
            health = HealthDto(name = "STUDIO-MAC", upstream = "2.4.1", protocol = 1),
            projects = listOf(project, second),
            recentSessions = listOf(project to session, second to idle),
            attention = listOf(
                Approval(
                    id = "per_demo",
                    sessionId = session.id,
                    action = "bash",
                    resources = listOf("bun test src/session/retry.test.ts"),
                    message = "Run the focused retry test suite",
                ),
            ),
            lastSync = now,
        )
    }
}
