package dev.ocx.remote

import dev.ocx.remote.data.SessionDto
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ModelsBusyTest {
    private fun session(busy: Long?, idle: Long?, outcome: String? = null) = SessionDto(
        id = "s",
        projectID = "p",
        outcome = outcome,
        time = buildJsonObject {
            if (busy != null) put("busy", JsonPrimitive(busy))
            if (idle != null) put("idle", JsonPrimitive(idle))
        },
    )

    @Test
    fun newRunIsBusyAfterPriorOutcome() {
        assertTrue(session(busy = 2_000, idle = 1_000, outcome = "succeeded").isBusy)
    }

    @Test
    fun completedRunIsIdle() {
        assertFalse(session(busy = 1_000, idle = 2_000, outcome = "succeeded").isBusy)
    }

    @Test
    fun busyWithoutIdleIsActive() {
        assertTrue(session(busy = 1_000, idle = null).isBusy)
    }
}
