package dev.ocx.remote.data

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Handles notification actions for approvals. The receiver is not exported, so
 * only this app's immutable PendingIntents can invoke it. It replies using the
 * exact saved connection that raised the request; it never falls back to a
 * different saved computer. "Always" requires a second confirmation tap via a
 * follow-up notification before the host receives confirm=true.
 */
class ApprovalActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val projectId = intent.getStringExtra("projectId").orEmpty()
        val sessionId = intent.getStringExtra("sessionId").orEmpty()
        val approvalId = intent.getStringExtra("approvalId").orEmpty()
        val decision = intent.getStringExtra("decision").orEmpty()
        val connectionId = intent.getStringExtra("connectionId").orEmpty()
        val confirmAlways = intent.getBooleanExtra("confirmAlways", false)
        if (projectId.isBlank() || sessionId.isBlank() || approvalId.isBlank()) return
        if (!ApprovalNotification.isDismiss(decision) && !ApprovalNotification.validDecision(decision)) return

        val pending = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val store = SecureStore(context)
                val notifications = NotificationCenter(context, store)
                if (ApprovalNotification.isDismiss(decision)) {
                    notifications.cancelApprovalConfirmation(approvalId)
                    return@launch
                }
                val connections = store.loadConnections()
                val connection = connections.firstOrNull { it.id == connectionId && connectionId.isNotBlank() }
                if (connection == null) {
                    // Never route an approval to another saved host when the
                    // originating connection was removed or expired.
                    notifications.cancelApproval(approvalId)
                    return@launch
                }
                if (decision == "always" && !confirmAlways) {
                    notifications.notifyAlwaysConfirm(projectId, sessionId, approvalId, connectionId)
                    return@launch
                }
                val signer = AndroidDeviceKeyStore().load(connection.id) ?: return@launch
                RemoteApi(connection, signer).replyApproval(
                    projectId,
                    sessionId,
                    approvalId,
                    decision,
                    decision == "always" && confirmAlways,
                )
                notifications.cancelApproval(approvalId)
                notifications.notifyDecisionDone(decision, connectionId)
            } catch (_: Exception) {
                // The approval stays pending on the host; the next app open
                // re-surfaces it in Needs attention.
            } finally {
                pending.finish()
            }
        }
    }
}
