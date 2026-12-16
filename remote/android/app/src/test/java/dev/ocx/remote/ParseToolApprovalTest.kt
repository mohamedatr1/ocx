package dev.ocx.remote

import dev.ocx.remote.data.parseApproval
import dev.ocx.remote.data.parseTool
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ParseToolApprovalTest {
    private fun toolPart(metadataSessionId: String?) = buildJsonObject {
        put("id", JsonPrimitive("prt_1"))
        put("type", JsonPrimitive("tool"))
        put("name", JsonPrimitive("task"))
        put("state", buildJsonObject {
            put("status", JsonPrimitive("completed"))
            put("input", JsonPrimitive("""{"description":"Investigate auth"}"""))
            put("content", JsonPrimitive("[{\"type\":\"text\",\"text\":\"done\"}]"))
            put("metadata", buildJsonObject {
                if (metadataSessionId != null) put("sessionID", JsonPrimitive(metadataSessionId))
            })
        })
    }

    @Test
    fun taskToolCapturesChildSessionId() {
        val tool = parseTool(toolPart("ses_child123"))
        assertEquals("task", tool.name)
        assertEquals("ses_child123", tool.childSessionId)
    }

    @Test
    fun plainToolHasNoChildSession() {
        val tool = parseTool(toolPart(null))
        assertNull(tool.childSessionId)
    }

    @Test
    fun approvalCarriesProjectIdForReplyWithoutChat() {
        val element = buildJsonObject {
            put("id", JsonPrimitive("perm_1"))
            put("sessionID", JsonPrimitive("ses_1"))
            put("action", JsonPrimitive("bash"))
            put("resources", JsonPrimitive("[\"rm -rf build\"]"))
        }
        val approval = parseApproval(element, "ses_1", "proj_1")
        assertEquals("perm_1", approval?.id)
        assertEquals("ses_1", approval?.sessionId)
        assertEquals("proj_1", approval?.projectId)
    }
}
