package dev.ocx.remote

import dev.ocx.remote.data.chatDeepLink
import dev.ocx.remote.data.parseApproval
import dev.ocx.remote.data.parseChatMessages
import dev.ocx.remote.data.parseForms
import dev.ocx.remote.data.parseTool
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ParsingRobustnessTest {
    @Test
    fun malformedHostChatEntriesAreDroppedWithoutThrowing() {
        val badId = buildJsonObject {
            put("id", JsonArray(listOf(JsonPrimitive("nested"))))
            put("type", JsonPrimitive("user"))
        }
        val malformedFields = buildJsonObject {
            put("id", JsonPrimitive("msg_1"))
            put("type", JsonPrimitive("assistant"))
            put("time", JsonPrimitive("not-an-object"))
            put("content", JsonPrimitive("not-an-array"))
            put("error", JsonPrimitive("not-an-object"))
        }
        val good = buildJsonObject {
            put("id", JsonPrimitive("msg_2"))
            put("type", JsonPrimitive("assistant"))
            put("time", buildJsonObject { put("created", JsonPrimitive(5)) })
            put("content", JsonArray(listOf(buildJsonObject {
                put("type", JsonPrimitive("text"))
                put("text", JsonPrimitive("ok"))
            })))
        }
        val parsed = parseChatMessages(listOf(badId, malformedFields, good))
        assertEquals(listOf("msg_1", "msg_2"), parsed.map { it.id })
    }

    @Test
    fun malformedApprovalsFormsAndToolsDoNotThrow() {
        val approval = buildJsonObject {
            put("id", JsonArray(listOf(JsonPrimitive("x"))))
            put("resources", JsonPrimitive("not-an-array"))
            put("source", JsonPrimitive("not-an-object"))
        }
        assertNull(parseApproval(approval, "ses_1"))
        val badForm = buildJsonObject {
            put("id", JsonArray(listOf(JsonPrimitive("x"))))
            put("fields", JsonPrimitive("not-an-array"))
        }
        assertTrue(parseForms(listOf(badForm), "ses_1").isEmpty())
        val tool = parseTool(buildJsonObject {
            put("id", JsonArray(listOf(JsonPrimitive("x"))))
            put("state", buildJsonObject {
                put("status", JsonArray(listOf(JsonPrimitive("x"))))
                put("content", JsonPrimitive("not-an-array"))
                put("metadata", JsonPrimitive("not-an-object"))
            })
        })
        assertEquals("tool", tool.name)
    }

    @Test
    fun deepLinkExtrasRejectRouteInjection() {
        assertNull(chatDeepLink("../../etc", "ses_1"))
        assertNull(chatDeepLink("project", "ses/1"))
        assertNull(chatDeepLink("", "ses_1"))
        assertNull(chatDeepLink("project", "a".repeat(81)))
        assertEquals("project-1" to "ses_abc123", chatDeepLink("project-1", "ses_abc123"))
    }
}
