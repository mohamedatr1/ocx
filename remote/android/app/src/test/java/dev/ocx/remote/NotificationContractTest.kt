package dev.ocx.remote

import dev.ocx.remote.data.ApprovalNotification
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class NotificationContractTest {
    @Test
    fun approvalNotificationIdentityIsStableAndDistinct() {
        assertEquals("approval:perm_1", ApprovalNotification.key("perm_1"))
        assertEquals(ApprovalNotification.key("perm_1").hashCode(), ApprovalNotification.id("perm_1"))
        assertNotEquals(ApprovalNotification.id("perm_1"), ApprovalNotification.id("perm_2"))
        assertEquals("approval-confirm:perm_1", ApprovalNotification.confirmKey("perm_1"))
        assertEquals(ApprovalNotification.confirmKey("perm_1").hashCode(), ApprovalNotification.confirmId("perm_1"))
        assertNotEquals(ApprovalNotification.id("perm_1"), ApprovalNotification.confirmId("perm_1"))
    }

    @Test
    fun onlyCompanionDecisionsAndLocalDismissAreAccepted() {
        assertTrue(ApprovalNotification.validDecision("once"))
        assertTrue(ApprovalNotification.validDecision("always"))
        assertTrue(ApprovalNotification.validDecision("reject"))
        assertFalse(ApprovalNotification.validDecision("allow"))
        assertFalse(ApprovalNotification.validDecision("ALWAYS"))
        assertFalse(ApprovalNotification.validDecision(""))
        assertTrue(ApprovalNotification.isDismiss("dismiss"))
        assertFalse(ApprovalNotification.isDismiss("reject"))
    }
}
