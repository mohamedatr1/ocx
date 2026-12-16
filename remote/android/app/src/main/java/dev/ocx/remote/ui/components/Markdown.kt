package dev.ocx.remote.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.ocx.remote.ui.theme.OcxError
import dev.ocx.remote.ui.theme.OcxSuccess
import dev.ocx.remote.ui.theme.OcxWarning

private data class Block(val kind: Kind, val text: String, val language: String = "") {
    enum class Kind { Paragraph, Heading, Bullet, Numbered, Quote, Code }
}

@Composable
fun MarkdownText(text: String, modifier: Modifier = Modifier) {
    val blocks = remember(text) { parseBlocks(text) }
    SelectionContainer {
        Column(modifier.fillMaxWidth()) {
            var index = 0
            while (index < blocks.size) {
                val block = blocks[index]
                when (block.kind) {
                    Block.Kind.Code -> {
                        CodeBlock(block.text, block.language)
                        Spacer(Modifier.padding(bottom = 8.dp))
                    }
                    Block.Kind.Heading -> {
                        Text(
                            block.text,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(top = 8.dp, bottom = 5.dp),
                        )
                    }
                    Block.Kind.Bullet -> {
                        Row(Modifier.fillMaxWidth().padding(bottom = 4.dp)) {
                            Text("•", color = MaterialTheme.colorScheme.primary, modifier = Modifier.width(18.dp), style = MaterialTheme.typography.bodyLarge)
                            InlineMarkdown(block.text, Modifier.weight(1f))
                        }
                    }
                    Block.Kind.Numbered -> {
                        Row(Modifier.fillMaxWidth().padding(bottom = 4.dp)) {
                            Text("›", color = MaterialTheme.colorScheme.primary, modifier = Modifier.width(18.dp), style = MaterialTheme.typography.bodyLarge)
                            InlineMarkdown(block.text, Modifier.weight(1f))
                        }
                    }
                    Block.Kind.Quote -> {
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(3.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(10.dp)) {
                            Text(block.text, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                    Block.Kind.Paragraph -> {
                        InlineMarkdown(block.text, Modifier.padding(bottom = 7.dp))
                    }
                }
                index++
            }
        }
    }
}

@Composable
fun InlineMarkdown(text: String, modifier: Modifier = Modifier) {
    val strong = MaterialTheme.colorScheme.primary
    val codeBackground = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.13f)
    val annotated = remember(text, strong, codeBackground) { inline(text, strong, codeBackground) }
    Text(annotated, modifier = modifier, style = MaterialTheme.typography.bodyLarge)
}

private fun inline(text: String, strong: Color, codeBackground: Color): AnnotatedString = buildAnnotatedString {
    var index = 0
    while (index < text.length) {
        when {
            text.startsWith("**", index) -> {
                val end = text.indexOf("**", index + 2)
                if (end == -1) {
                    append(text[index]); index++
                } else {
                    withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = strong)) { append(text.substring(index + 2, end)) }
                    index = end + 2
                }
            }
            text[index] == '`' -> {
                val end = text.indexOf('`', index + 1)
                if (end == -1) {
                    append(text[index]); index++
                } else {
                    withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = codeBackground, fontSize = 13.sp)) {
                        append(" " + text.substring(index + 1, end) + " ")
                    }
                    index = end + 1
                }
            }
            else -> {
                append(text[index]); index++
            }
        }
    }
}

private fun parseBlocks(text: String): List<Block> {
    val blocks = mutableListOf<Block>()
    val lines = text.replace("\r\n", "\n").split("\n")
    val paragraph = StringBuilder()
    fun flush() {
        if (paragraph.isNotBlank()) blocks += Block(Block.Kind.Paragraph, paragraph.toString().trim())
        paragraph.clear()
    }
    var index = 0
    while (index < lines.size) {
        val line = lines[index]
        if (line.trimStart().startsWith("```")) {
            flush()
            val language = line.trim().removePrefix("```").trim()
            val code = StringBuilder()
            index++
            while (index < lines.size && !lines[index].trimStart().startsWith("```")) {
                if (code.isNotEmpty()) code.append('\n')
                code.append(lines[index])
                index++
            }
            blocks += Block(Block.Kind.Code, code.toString(), language)
        } else if (line.startsWith("#")) {
            flush()
            blocks += Block(Block.Kind.Heading, line.trimStart('#').trim())
        } else if (line.trimStart().startsWith("- ") || line.trimStart().startsWith("* ")) {
            flush()
            blocks += Block(Block.Kind.Bullet, line.trimStart().substring(2))
        } else if (REGEX_NUMBERED.matches(line.trimStart())) {
            flush()
            blocks += Block(Block.Kind.Numbered, REGEX_NUMBERED.replace(line.trimStart(), ""))
        } else if (line.trimStart().startsWith("> ")) {
            flush()
            blocks += Block(Block.Kind.Quote, line.trimStart().substring(2))
        } else if (line.isBlank()) {
            flush()
        } else {
            if (paragraph.isNotEmpty()) paragraph.append(' ')
            paragraph.append(line.trim())
        }
        index++
    }
    flush()
    return blocks
}

private val REGEX_NUMBERED = Regex("^\\d+[.)]\\s+")

@Composable
fun CodeBlock(code: String, language: String = "") {
    val clipboard = LocalClipboardManager.current
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(3.dp)).background(Color(0xFF0C0C0A)),
    ) {
        Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = 4.dp, top = 5.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            Text(
                language.ifBlank { "code" }.lowercase(),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontFamily = FontFamily.Monospace,
                fontSize = 10.sp,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = { clipboard.setText(AnnotatedString(code)) }, modifier = Modifier.width(34.dp)) {
                Icon(Icons.Rounded.ContentCopy, contentDescription = "Copy code", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.width(15.dp))
            }
        }
        Text(
            highlight(code, language),
            modifier = Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp),
            fontFamily = FontFamily.Monospace,
            fontSize = 12.5.sp,
            lineHeight = 18.sp,
            softWrap = false,
        )
    }
}

@Composable
private fun highlight(code: String, language: String): AnnotatedString {
    val keywords = setOf(
        "fun", "val", "var", "class", "object", "interface", "if", "else", "when", "return", "import", "package",
        "const", "suspend", "private", "public", "override", "data", "sealed", "null", "true", "false", "let", "in",
        "type", "interface", "extends", "async", "await", "function", "export", "default", "new", "throw", "try", "catch",
        "def", "from", "as", "for", "while", "with", "yield",
    )
    return buildAnnotatedString {
        val token = Regex("//.*|/\\*.*?\\*/|#[^\\n]*|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|\\b[A-Za-z_][A-Za-z0-9_]*\\b|\\b\\d+(?:\\.\\d+)?\\b")
        var index = 0
        for (match in token.findAll(code)) {
            if (match.range.first > index) append(code.substring(index, match.range.first))
            val value = match.value
            val color = when {
                value.startsWith("//") || value.startsWith("/*") || value.startsWith("#") -> MaterialTheme.colorScheme.onSurfaceVariant
                value.startsWith("\"") || value.startsWith("'") -> OcxSuccess
                value.matches(Regex("\\d+(?:\\.\\d+)?")) -> OcxWarning
                value in keywords -> MaterialTheme.colorScheme.primary
                else -> MaterialTheme.colorScheme.onSurface
            }
            withStyle(SpanStyle(color = color)) { append(value) }
            index = match.range.last + 1
        }
        if (index < code.length) append(code.substring(index))
    }
}

private val MaterialThemeColor = Color(0xFFE8E5DA)
