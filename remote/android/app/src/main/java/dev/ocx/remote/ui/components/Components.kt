package dev.ocx.remote.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.ocx.remote.ui.theme.OcxAccent
import dev.ocx.remote.ui.theme.OcxBorder
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxFaint
import dev.ocx.remote.ui.theme.OcxMuted
import dev.ocx.remote.ui.theme.OcxSuccess
import dev.ocx.remote.ui.theme.OcxWarning

private val Sharp = androidx.compose.ui.graphics.RectangleShape
private val Hairline = androidx.compose.ui.graphics.RectangleShape

@Composable
fun OcxCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    padding: Int = 14,
    content: @Composable () -> Unit,
) {
    Surface(
        modifier = modifier.then(if (onClick != null) Modifier.clip(Sharp).clickable(onClick = onClick) else Modifier),
        shape = Sharp,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Box(Modifier.padding(padding.dp)) { content() }
    }
}

@Composable
fun OcxPrimaryButton(
    text: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    onClick: () -> Unit,
) {
    Button(
        onClick = onClick,
        modifier = modifier.height(42.dp),
        enabled = enabled && !loading,
        shape = Sharp,
        border = BorderStroke(1.dp, OcxAccent),
        colors = ButtonDefaults.buttonColors(
            containerColor = OcxAccent.copy(alpha = 0.06f),
            contentColor = OcxAccent,
        ),
    ) {
        if (loading) {
            CircularProgressIndicator(Modifier.size(14.dp), strokeWidth = 1.5.dp, color = OcxAccent)
        } else {
            Text("> ${text.uppercase()}", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Medium, letterSpacing = 0.4.sp)
        }
    }
}

@Composable
fun OcxSecondaryButton(
    text: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.height(38.dp),
        shape = Sharp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.onBackground),
    ) {
        Text("[ ${text.uppercase()} ]", style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun OcxTopBar(
    title: String,
    subtitle: String? = null,
    onBack: (() -> Unit)? = null,
    actions: @Composable () -> Unit = {},
) {
    Column {
        Row(
            Modifier.fillMaxWidth().padding(start = if (onBack == null) 16.dp else 4.dp, end = 8.dp, top = 10.dp, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (onBack != null) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = MaterialTheme.colorScheme.onBackground, modifier = Modifier.size(19.dp))
                }
                Spacer(Modifier.width(2.dp))
            }
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (subtitle != null) {
                    Text(
                        subtitle,
                        style = MaterialTheme.typography.labelSmall,
                        color = OcxMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            actions()
        }
        HairlineRule()
    }
}

@Composable
fun HairlineRule(modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.outlineVariant) {
    Box(modifier.fillMaxWidth().height(1.dp).background(color))
}

@Composable
fun OcxPill(
    text: String,
    color: Color = MaterialTheme.colorScheme.onSurfaceVariant,
    background: Color = MaterialTheme.colorScheme.surfaceVariant,
    modifier: Modifier = Modifier,
) {
    Text(
        "[$text]",
        modifier = modifier,
        style = MaterialTheme.typography.labelSmall,
        color = color,
        fontFamily = FontFamily.Monospace,
        maxLines = 1,
    )
}

@Composable
fun StatusPill(text: String, tone: Tone = Tone.Neutral) {
    val color = when (tone) {
        Tone.Success -> OcxSuccess
        Tone.Warning -> OcxWarning
        Tone.Error -> OcxError
        Tone.Accent -> OcxAccent
        Tone.Neutral -> MaterialTheme.colorScheme.onSurfaceVariant
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(4.dp).background(color))
        Spacer(Modifier.width(4.dp))
        Text("[${text.uppercase()}]", style = MaterialTheme.typography.labelSmall, color = color, fontSize = 9.sp, letterSpacing = 0.5.sp)
    }
}

enum class Tone { Success, Warning, Error, Accent, Neutral }

@Composable
fun SectionTitle(title: String, action: Pair<String, () -> Unit>? = null, index: String? = null) {
    Column(Modifier.padding(top = 20.dp, bottom = 8.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("── ", style = MaterialTheme.typography.labelSmall, color = OcxFaint)
            if (index != null) {
                Text(index.padStart(2, '0') + " ", style = MaterialTheme.typography.labelSmall, color = OcxAccent)
            }
            Text(title.uppercase(), style = MaterialTheme.typography.labelSmall, color = OcxMuted, letterSpacing = 1.0.sp)
            Spacer(Modifier.width(7.dp))
            HairlineRule(Modifier.weight(1f))
            if (action != null) {
                Spacer(Modifier.width(7.dp))
                Text("[${action.first.uppercase()}]", Modifier.clickable(onClick = action.second), style = MaterialTheme.typography.labelSmall, color = OcxAccent, fontSize = 9.sp)
            }
        }
        Spacer(Modifier.height(5.dp))
    }
}

@Composable
fun EmptyState(icon: ImageVector, title: String, body: String, action: (@Composable () -> Unit)? = null) {
    Column(
        Modifier.fillMaxWidth().padding(vertical = 34.dp, horizontal = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Surface(shape = Hairline, color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
            Icon(icon, null, modifier = Modifier.padding(11.dp).size(22.dp), tint = OcxMuted)
        }
        Spacer(Modifier.height(13.dp))
        Text(title, style = MaterialTheme.typography.titleMedium)
        Spacer(Modifier.height(4.dp))
        Text(
            body,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.fillMaxWidth(),
        )
        if (action != null) {
            Spacer(Modifier.height(14.dp))
            action()
        }
    }
}

@Composable
fun OcxLoader(label: String = "Loading") {
    Row(Modifier.fillMaxWidth().padding(22.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
        CircularProgressIndicator(Modifier.size(14.dp), strokeWidth = 1.5.dp, color = OcxAccent)
        Spacer(Modifier.width(8.dp))
        Text(label, style = MaterialTheme.typography.labelSmall, color = OcxMuted)
    }
}

@Composable
fun ErrorStrip(message: String, onRetry: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().clip(Sharp).background(OcxError.copy(alpha = 0.08f)).padding(10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.width(2.dp).height(26.dp).background(OcxError))
        Spacer(Modifier.width(9.dp))
        Text(message, style = MaterialTheme.typography.bodyMedium, color = OcxError, modifier = Modifier.weight(1f))
        if (onRetry != null) {
            Text("RETRY", Modifier.clickable(onClick = onRetry).padding(6.dp), style = MaterialTheme.typography.labelSmall, color = OcxError)
        }
    }
}

@Composable
fun MonoText(text: String, color: Color = MaterialTheme.colorScheme.onSurface, maxLines: Int = Int.MAX_VALUE) {
    Text(
        text,
        fontFamily = FontFamily.Monospace,
        style = MaterialTheme.typography.bodyMedium,
        color = color,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
    )
}

@Composable
fun Dot(active: Boolean) {
    Box(Modifier.size(5.dp).clip(CircleShape).background(if (active) OcxSuccess else OcxError))
}

@Composable
fun InlineDivider(modifier: Modifier = Modifier) {
    HairlineRule(modifier)
}

@Composable
fun Meta(text: String, modifier: Modifier = Modifier, color: Color = OcxMuted) {
    Text(text, modifier = modifier, style = MaterialTheme.typography.labelSmall, color = color)
}

@Composable
fun OcxListRow(
    modifier: Modifier = Modifier,
    leading: (@Composable () -> Unit)? = null,
    title: String,
    subtitle: String? = null,
    meta: String? = null,
    metaColor: Color = OcxMuted,
    onClick: (() -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier.then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .fillMaxWidth().padding(horizontal = 2.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leading != null) {
            leading()
            Spacer(Modifier.width(11.dp))
        }
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (subtitle != null) {
                Spacer(Modifier.height(1.dp))
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (meta != null) {
            Spacer(Modifier.width(8.dp))
            Text(meta, style = MaterialTheme.typography.labelSmall, color = metaColor, maxLines = 1)
        }
        if (trailing != null) {
            Spacer(Modifier.width(6.dp))
            trailing()
        }
    }
}

@Composable
fun TerminalPanel(
    label: String,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        shape = Sharp,
    ) {
        Column {
            Row(
                Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant).padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(4.dp).background(OcxAccent))
                Spacer(Modifier.width(7.dp))
                Text(label.uppercase(), style = MaterialTheme.typography.labelSmall, color = OcxMuted, letterSpacing = 1.sp)
            }
            Box(Modifier.padding(12.dp)) { content() }
        }
    }
}

@Composable
fun TerminalSearchField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
) {
    androidx.compose.foundation.layout.Row(
        modifier.fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, Sharp)
            .background(MaterialTheme.colorScheme.surface)
            .padding(horizontal = 10.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(">", style = MaterialTheme.typography.labelLarge, color = OcxAccent)
        Spacer(Modifier.width(7.dp))
        androidx.compose.foundation.layout.Box(Modifier.weight(1f)) {
            if (value.isEmpty()) Text(placeholder, style = MaterialTheme.typography.bodyMedium, color = OcxFaint)
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                textStyle = MaterialTheme.typography.bodyMedium.copy(color = MaterialTheme.colorScheme.onSurface),
                singleLine = true,
                cursorBrush = SolidColor(OcxAccent),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
fun TerminalField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String = "",
    modifier: Modifier = Modifier,
    capitalization: KeyboardCapitalization = KeyboardCapitalization.None,
    keyboardType: KeyboardType = KeyboardType.Text,
) {
    Column(modifier.fillMaxWidth()) {
        Text(label.uppercase(), style = MaterialTheme.typography.labelSmall, color = OcxMuted)
        Spacer(Modifier.height(4.dp))
        androidx.compose.foundation.layout.Row(
            Modifier.fillMaxWidth()
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, Sharp)
                .background(MaterialTheme.colorScheme.surface)
                .padding(horizontal = 10.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(">", style = MaterialTheme.typography.labelLarge, color = OcxAccent)
            Spacer(Modifier.width(7.dp))
            androidx.compose.foundation.layout.Box(Modifier.weight(1f)) {
                if (value.isEmpty()) Text(placeholder, style = MaterialTheme.typography.bodyMedium, color = OcxFaint)
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    textStyle = MaterialTheme.typography.bodyMedium.copy(color = MaterialTheme.colorScheme.onSurface),
                    singleLine = true,
                    cursorBrush = SolidColor(OcxAccent),
                    keyboardOptions = KeyboardOptions(
                        keyboardType = keyboardType,
                        capitalization = capitalization,
                        autoCorrect = false,
                    ),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}
