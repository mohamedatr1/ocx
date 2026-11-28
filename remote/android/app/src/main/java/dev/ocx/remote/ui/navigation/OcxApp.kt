package dev.ocx.remote.ui.navigation

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import dev.ocx.remote.OcxViewModel
import dev.ocx.remote.data.PairingStage
import dev.ocx.remote.ui.screens.ActivityScreen
import dev.ocx.remote.ui.screens.ChatScreen
import dev.ocx.remote.ui.screens.DiffScreen
import dev.ocx.remote.ui.screens.FilesScreen
import dev.ocx.remote.ui.screens.HomeScreen
import dev.ocx.remote.ui.screens.HostFilesScreen
import dev.ocx.remote.ui.screens.OnboardingScreen
import dev.ocx.remote.ui.screens.PairingFlowScreen
import dev.ocx.remote.ui.screens.ProjectDetailScreen
import dev.ocx.remote.ui.screens.ProjectsScreen
import dev.ocx.remote.ui.screens.SessionsScreen
import dev.ocx.remote.ui.screens.SettingsScreen
import dev.ocx.remote.ui.components.HairlineRule
import dev.ocx.remote.ui.theme.OcxAccent
import dev.ocx.remote.ui.theme.OcxFaint
import dev.ocx.remote.ui.theme.OcxMuted

private data class Destination(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Destination("home", "Home", Icons.Rounded.Home),
    Destination("projects", "Projects", Icons.Rounded.Folder),
    Destination("sessions", "Sessions", Icons.Rounded.History),
    Destination("activity", "Activity", Icons.Rounded.Notifications),
    Destination("settings", "Settings", Icons.Rounded.Settings),
)

@Composable
fun OcxApp(
    viewModel: OcxViewModel,
    deepLink: Pair<String, String>?,
    onConsumeDeepLink: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var onboardingPairing by remember { mutableStateOf(false) }

    if (state.connection == null) {
        BackHandler(enabled = onboardingPairing) { onboardingPairing = false }
        if (onboardingPairing) {
            PairingFlowScreen(viewModel, onBack = { onboardingPairing = false })
        } else {
            OnboardingScreen(onAddComputer = { onboardingPairing = true })
        }
        return
    }

    val nav = rememberNavController()
    val backStack by nav.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route
    val bottomVisible = currentRoute in tabs.map { it.route }
    BackHandler(enabled = currentRoute != null && currentRoute != "home") {
        nav.popBackStack()
    }

    LaunchedEffect(deepLink, state.connection) {
        val link = deepLink
        if (link != null && state.connection != null) {
            nav.navigate("chat/${link.first}/${link.second}")
            onConsumeDeepLink()
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            if (bottomVisible) {
                Column(Modifier.background(MaterialTheme.colorScheme.surface).navigationBarsPadding()) {
                    HairlineRule()
                    Row(Modifier.height(60.dp)) {
                        tabs.forEach { destination ->
                            val selected = currentRoute == destination.route
                            Column(
                                Modifier.weight(1f).fillMaxSize().clickable {
                                    nav.navigate(destination.route) {
                                        popUpTo(nav.graph.findStartDestination().id) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center,
                            ) {
                                Icon(
                                    destination.icon,
                                    contentDescription = destination.label,
                                    tint = if (selected) OcxAccent else OcxFaint,
                                    modifier = Modifier.size(20.dp),
                                )
                                Spacer(Modifier.height(3.dp))
                                Text(
                                    destination.label,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (selected) OcxAccent else OcxFaint,
                                    fontSize = 10.sp,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            NavHost(navController = nav, startDestination = "home") {
                composable("home") {
                    HomeScreen(
                        viewModel,
                        onOpenProject = { nav.navigate("project/$it") },
                        onOpenSession = { projectId, sessionId -> nav.navigate("chat/$projectId/$sessionId") },
                        onProjects = { nav.navigate("projects") },
                        onActivity = { nav.navigate("activity") },
                        onSettings = { nav.navigate("settings") },
                        onHostFiles = {
                            state.projects.firstOrNull()?.id?.let { nav.navigate("hostfiles/$it") }
                                ?: nav.navigate("projects")
                        },
                    )
                }
                composable("projects") {
                    ProjectsScreen(viewModel, onOpenProject = { nav.navigate("project/$it") }, onAddComputer = { nav.navigate("pair") })
                }
                composable("sessions") {
                    SessionsScreen(viewModel, onOpenSession = { p, s -> nav.navigate("chat/$p/$s") })
                }
                composable("activity") {
                    ActivityScreen(viewModel, onOpenSession = { p, s -> nav.navigate("chat/$p/$s") })
                }
                composable("settings") {
                    SettingsScreen(viewModel, onAddComputer = { nav.navigate("pair") })
                }
                composable("pair") {
                    PairingFlowScreen(viewModel, onBack = {
                        if (viewModel.state.value.pairing is PairingStage.Connected) {
                            nav.popBackStack("home", false)
                        } else {
                            nav.popBackStack()
                        }
                    })
                }
                composable(
                    "project/{projectId}",
                    arguments = listOf(navArgument("projectId") { type = NavType.StringType }),
                ) { entry ->
                    val projectId = entry.arguments?.getString("projectId") ?: return@composable
                    ProjectDetailScreen(
                        viewModel = viewModel,
                        projectId = projectId,
                        onBack = { nav.popBackStack() },
                        onOpenSession = { p, s -> nav.navigate("chat/$p/$s") },
                        onFiles = { nav.navigate("files/$it") },
                        onDiff = { nav.navigate("diff/$it") },
                    )
                }
                composable(
                    "chat/{projectId}/{sessionId}",
                    arguments = listOf(
                        navArgument("projectId") { type = NavType.StringType },
                        navArgument("sessionId") { type = NavType.StringType },
                    ),
                ) { entry ->
                    val projectId = entry.arguments?.getString("projectId") ?: return@composable
                    val sessionId = entry.arguments?.getString("sessionId") ?: return@composable
                    ChatScreen(
                        viewModel = viewModel,
                        projectId = projectId,
                        sessionId = sessionId,
                        onBack = { nav.popBackStack() },
                        onFiles = { nav.navigate("files/$projectId") },
                        onDiff = { nav.navigate("diffSession/$projectId/$sessionId") },
                        onSessions = { nav.navigate("sessions") },
                        onProjects = { nav.navigate("projects") },
                        onNewSession = { nav.navigate("project/$projectId") },
                        onPair = { nav.navigate("pair") },
                    )
                }
                composable(
                    "files/{projectId}",
                    arguments = listOf(navArgument("projectId") { type = NavType.StringType }),
                ) { entry ->
                    val projectId = entry.arguments?.getString("projectId") ?: return@composable
                    FilesScreen(
                        viewModel,
                        projectId,
                        onBack = { nav.popBackStack() },
                        onHostFiles = { nav.navigate("hostfiles/$projectId") },
                    )
                }
                composable(
                    "hostfiles/{projectId}",
                    arguments = listOf(navArgument("projectId") { type = NavType.StringType }),
                ) { entry ->
                    val projectId = entry.arguments?.getString("projectId") ?: return@composable
                    HostFilesScreen(
                        viewModel,
                        projectId,
                        onBack = { nav.popBackStack() },
                        onOpenSession = { p, s -> nav.navigate("chat/$p/$s") },
                    )
                }
                composable(
                    "diff/{projectId}",
                    arguments = listOf(navArgument("projectId") { type = NavType.StringType }),
                ) { entry ->
                    val projectId = entry.arguments?.getString("projectId") ?: return@composable
                    DiffScreen(viewModel, projectId, sessionId = null, onBack = { nav.popBackStack() })
                }
                composable(
                    "diffSession/{projectId}/{sessionId}",
                    arguments = listOf(
                        navArgument("projectId") { type = NavType.StringType },
                        navArgument("sessionId") { type = NavType.StringType },
                    ),
                ) { entry ->
                    val projectId = entry.arguments?.getString("projectId") ?: return@composable
                    val sessionId = entry.arguments?.getString("sessionId") ?: return@composable
                    DiffScreen(viewModel, projectId, sessionId = sessionId, onBack = { nav.popBackStack() })
                }
            }
        }
    }
}
