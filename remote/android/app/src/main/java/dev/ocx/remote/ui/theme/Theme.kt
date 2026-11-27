package dev.ocx.remote.ui.theme

import android.app.Activity
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import dev.ocx.remote.R

val OcxSans = FontFamily(
    Font(R.font.geist_regular, FontWeight.Normal),
    Font(R.font.geist_medium, FontWeight.Medium),
    Font(R.font.geist_semibold, FontWeight.SemiBold),
)

val OcxMono = FontFamily(
    Font(R.font.geist_mono_regular, FontWeight.Normal),
)

// Geist dark, the visual language of a Vercel dashboard: near-black canvas,
// white primary actions, quiet graphite borders and one restrained blue signal.
val OcxInk = Color(0xFF000000)
val OcxSurface = Color(0xFF0A0A0A)
val OcxElevated = Color(0xFF111111)
val OcxBorder = Color(0xFF262626)
val OcxWarmWhite = Color(0xFFEDEDED)
val OcxMuted = Color(0xFFA1A1A1)
val OcxFaint = Color(0xFF666666)
val OcxAccent = Color(0xFFEDEDED)
val OcxAccentPressed = Color(0xFFFFFFFF)
val OcxLink = Color(0xFF3291FF)
val OcxSuccess = Color(0xFF50E3C2)
val OcxWarning = Color(0xFFF5A623)
val OcxError = Color(0xFFFF5B5B)
val OcxCode = Color(0xFF0D0D0D)

private val Dark = darkColorScheme(
    primary = OcxAccent,
    onPrimary = OcxInk,
    primaryContainer = OcxElevated,
    onPrimaryContainer = OcxWarmWhite,
    secondary = OcxLink,
    onSecondary = OcxInk,
    secondaryContainer = OcxElevated,
    onSecondaryContainer = OcxWarmWhite,
    tertiary = OcxMuted,
    onTertiary = OcxInk,
    tertiaryContainer = OcxElevated,
    onTertiaryContainer = OcxWarmWhite,
    background = OcxInk,
    onBackground = OcxWarmWhite,
    surface = OcxSurface,
    onSurface = OcxWarmWhite,
    surfaceVariant = OcxElevated,
    onSurfaceVariant = OcxMuted,
    outline = OcxBorder,
    outlineVariant = OcxBorder,
    error = OcxError,
    onError = OcxInk,
    scrim = Color(0xCC000000),
)

val OcxTypography = Typography(
    displayLarge = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.SemiBold, fontSize = 36.sp, lineHeight = 40.sp, letterSpacing = (-1.1).sp),
    displaySmall = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.SemiBold, fontSize = 28.sp, lineHeight = 33.sp, letterSpacing = (-0.7).sp),
    headlineMedium = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.SemiBold, fontSize = 22.sp, lineHeight = 28.sp, letterSpacing = (-0.4).sp),
    titleLarge = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Medium, fontSize = 18.sp, lineHeight = 24.sp, letterSpacing = (-0.2).sp),
    titleMedium = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Medium, fontSize = 15.sp, lineHeight = 21.sp),
    bodyLarge = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Normal, fontSize = 15.sp, lineHeight = 23.sp),
    bodyMedium = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Normal, fontSize = 13.5.sp, lineHeight = 21.sp),
    labelLarge = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Medium, fontSize = 13.sp, lineHeight = 18.sp),
    labelMedium = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 16.sp, letterSpacing = 0.2.sp),
    labelSmall = TextStyle(fontFamily = OcxSans, fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 16.sp, letterSpacing = 0.3.sp),
)

@Composable
fun OcxTheme(content: @Composable () -> Unit) {
    // OCX Remote is a dark console. It does not flip to a light theme with the system.
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            window.statusBarColor = OcxInk.toArgb()
            window.navigationBarColor = OcxInk.toArgb()
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false
            WindowCompat.getInsetsController(window, view).isAppearanceLightNavigationBars = false
        }
    }
    MaterialTheme(colorScheme = Dark, typography = OcxTypography) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background,
            contentColor = MaterialTheme.colorScheme.onBackground,
            content = content,
        )
    }
}
