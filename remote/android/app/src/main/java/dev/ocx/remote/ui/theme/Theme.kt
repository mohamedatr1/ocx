package dev.ocx.remote.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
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
    surfaceContainerLowest = OcxInk,
    surfaceContainerLow = OcxSurface,
    surfaceContainer = OcxElevated,
    surfaceContainerHigh = Color(0xFF1A1A1A),
    surfaceContainerHighest = OcxBorder,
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

enum class OcxThemeMode { SYSTEM, LIGHT, DARK }

private val Light = lightColorScheme(
    primary = Color(0xFF171717),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFF4F4F5),
    onPrimaryContainer = Color(0xFF171717),
    secondary = OcxLink,
    onSecondary = Color(0xFFFFFFFF),
    tertiary = Color(0xFF525252),
    onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFF4F4F5),
    onTertiaryContainer = Color(0xFF171717),
    background = Color(0xFFFFFFFF),
    onBackground = Color(0xFF171717),
    surface = Color(0xFFFFFFFF),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFFAFAFA),
    surfaceContainer = Color(0xFFF4F4F5),
    surfaceContainerHigh = Color(0xFFECECEE),
    surfaceContainerHighest = Color(0xFFE4E4E7),
    onSurface = Color(0xFF171717),
    surfaceVariant = Color(0xFFF4F4F5),
    onSurfaceVariant = Color(0xFF525252),
    outline = Color(0xFFD4D4D8),
    outlineVariant = Color(0xFFE4E4E7),
    error = OcxError,
    onError = Color(0xFFFFFFFF),
    scrim = Color(0x66000000),
)

@Composable
fun OcxTheme(mode: OcxThemeMode = OcxThemeMode.SYSTEM, content: @Composable () -> Unit) {
    val dark = when (mode) {
        OcxThemeMode.SYSTEM -> isSystemInDarkTheme()
        OcxThemeMode.DARK -> true
        OcxThemeMode.LIGHT -> false
    }
    val scheme = if (dark) Dark else Light
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            window.statusBarColor = scheme.background.toArgb()
            window.navigationBarColor = scheme.background.toArgb()
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !dark
            WindowCompat.getInsetsController(window, view).isAppearanceLightNavigationBars = !dark
        }
    }
    MaterialTheme(colorScheme = scheme, typography = OcxTypography) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background,
            contentColor = MaterialTheme.colorScheme.onBackground,
            content = content,
        )
    }
}
