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
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import dev.ocx.remote.R

val OcxMono = FontFamily(
    Font(R.font.ibm_plex_mono_regular, FontWeight.Normal),
    Font(R.font.ibm_plex_mono_medium, FontWeight.Medium),
    Font(R.font.ibm_plex_mono_semibold, FontWeight.SemiBold),
)

// The remote surface follows the OCX terminal: warm graphite, paper-white type,
// one copper signal colour, and restrained status hues. No neon or decorative gradients.
val OcxInk = Color(0xFF0D0D0E)
val OcxSurface = Color(0xFF141416)
val OcxElevated = Color(0xFF1A1A1D)
val OcxBorder = Color(0xFF2B2B2F)
val OcxWarmWhite = Color(0xFFECE9E2)
val OcxMuted = Color(0xFF8D8A80)
val OcxFaint = Color(0xFF5E5B54)
val OcxAccent = Color(0xFFDDA06B)
val OcxAccentPressed = Color(0xFFC48754)
val OcxSuccess = Color(0xFF9BB4C4)
val OcxWarning = Color(0xFFE0B35C)
val OcxError = Color(0xFFD97366)
val OcxLightBg = Color(0xFFF1EEE6)
val OcxLightSurface = Color(0xFFFAF8F2)
val OcxLightInk = Color(0xFF1A1917)
val OcxLightMuted = Color(0xFF6F6A61)

private val Dark = darkColorScheme(
    primary = OcxAccent,
    onPrimary = OcxInk,
    primaryContainer = OcxAccent.copy(alpha = 0.12f),
    onPrimaryContainer = OcxAccent,
    secondary = OcxSuccess,
    onSecondary = OcxInk,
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
)

private val Light = lightColorScheme(
    primary = Color(0xFF9C5224),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFF0DFCF),
    onPrimaryContainer = Color(0xFF3A1E0C),
    secondary = Color(0xFF4F7185),
    onSecondary = Color.White,
    tertiary = OcxLightMuted,
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFFE8E3D8),
    onTertiaryContainer = OcxLightInk,
    background = OcxLightBg,
    onBackground = OcxLightInk,
    surface = OcxLightSurface,
    onSurface = OcxLightInk,
    surfaceVariant = Color(0xFFE8E3D8),
    onSurfaceVariant = OcxLightMuted,
    outline = Color(0xFFD2CCC0),
    outlineVariant = Color(0xFFDDD7CB),
    error = Color(0xFFA53D32),
    onError = Color.White,
)

val OcxTypography = Typography(
    displayLarge = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.SemiBold, fontSize = 34.sp, lineHeight = 39.sp, letterSpacing = (-1.2).sp),
    displaySmall = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.SemiBold, fontSize = 27.sp, lineHeight = 32.sp, letterSpacing = (-0.9).sp),
    headlineMedium = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Medium, fontSize = 20.sp, lineHeight = 26.sp, letterSpacing = (-0.3).sp),
    titleLarge = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Medium, fontSize = 17.sp, lineHeight = 23.sp, letterSpacing = (-0.2).sp),
    titleMedium = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Normal, fontSize = 13.5.sp, lineHeight = 21.sp),
    bodyMedium = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Normal, fontSize = 12.5.sp, lineHeight = 19.sp),
    labelLarge = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 17.sp, letterSpacing = 0.2.sp),
    labelSmall = TextStyle(fontFamily = OcxMono, fontWeight = FontWeight.Medium, fontSize = 10.sp, lineHeight = 14.sp, letterSpacing = 0.8.sp),
)

@Composable
fun OcxTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val view = LocalView.current
    val scheme = if (darkTheme) Dark else Light
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !darkTheme
        }
    }
    MaterialTheme(colorScheme = scheme, typography = OcxTypography) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = scheme.background,
            contentColor = scheme.onBackground,
            content = content,
        )
    }
}
