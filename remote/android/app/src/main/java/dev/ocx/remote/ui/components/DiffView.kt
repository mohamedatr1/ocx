package dev.ocx.remote.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.ocx.remote.data.DiffFileDto
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxSuccess

@Composable
fun DiffFileCard(file: DiffFileDto, initiallyExpanded: Boolean = false) {
    var expanded by remember { mutableStateOf(initiallyExpanded) }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(3.dp)).background(MaterialTheme.colorScheme.surface)) {
        Row(
            Modifier.fillMaxWidth().clickable { expanded = !expanded }.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StatusBadge(file.status)
            Spacer(Modifier.width(8.dp))
            Text(
                file.file,
                style = MaterialTheme.typography.bodyMedium,
                fontFamily = FontFamily.Monospace,
                modifier = Modifier.weight(1f),
                maxLines = 1,
            )
            Text("+${file.additions}", color = OcxSuccess, fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            Spacer(Modifier.width(5.dp))
            Text("-${file.deletions}", color = OcxError, fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            Spacer(Modifier.width(4.dp))
            Icon(
                if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.width(18.dp),
            )
        }
        if (expanded) {
            val lines = remember(file.patch) { file.patch.lines().take(1200) }
            Column(Modifier.fillMaxWidth().background(Color(0xFF0C0C0A)).padding(vertical = 6.dp)) {
                for (line in lines) {
                    val color = when {
                        line.startsWith("+") && !line.startsWith("+++") -> OcxSuccess
                        line.startsWith("-") && !line.startsWith("---") -> OcxError
                        line.startsWith("@@") -> MaterialTheme.colorScheme.onSurfaceVariant
                        else -> MaterialTheme.colorScheme.onSurface
                    }
                    Text(
                        line.ifEmpty { " " },
                        color = color,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        lineHeight = 16.sp,
                        softWrap = false,
                        maxLines = 1,
                        modifier = Modifier.padding(horizontal = 10.dp),
                    )
                }
                if (file.patch.lines().size > lines.size) {
                    Text(
                        "Diff truncated at ${lines.size} lines",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 11.sp,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun StatusBadge(status: String) {
    val color = when (status) {
        "added" -> OcxSuccess
        "deleted" -> OcxError
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }
    Text(
        status.uppercase(),
        color = color,
        fontSize = 9.sp,
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(color.copy(alpha = 0.12f)).padding(horizontal = 5.dp, vertical = 2.dp),
    )
}
