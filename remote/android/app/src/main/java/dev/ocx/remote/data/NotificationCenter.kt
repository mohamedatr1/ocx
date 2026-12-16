package dev.ocx.remote.data

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import dev.ocx.remote.MainActivity

/**
 * Local-only announcement state: true while an activity is started. System
 * notifications are suppressed in the foreground because the UI itself is the
 * authoritative surface.
 */
object AppVisibility {
    @Volatile var foreground: Boolean = false
}

/**
 * Pure approval-notification identifiers and decision validation shared by the
 * notification poster and the action receiver so cancellation always targets
 * the posted notification and unknown decisions are rejected.
 */
object ApprovalNotification {
    fun key(approvalId: String) = "approval:$approvalId"
    fun id(approvalId: String) = key(approvalId).hashCode()
    fun confirmKey(approvalId: String) = "approval-confirm:$approvalId"
    fun confirmId(approvalId: String) = confirmKey(approvalId).hashCode()
    fun validDecision(decision: String) = decision == "once" || decision == "always" || decision == "reject"
    fun isDismiss(decision: String) = decision == "dismiss"
}

/**
 * Generates local Android notifications. There is no FCM or push relay: while
 * the app process is alive and backgrounded, live events may post these
 * notifications; after Android kills the process no alerts are generated until
 * the app is opened again. See docs/remote/NOTIFICATIONS.md for the exact
 * delivery guarantees.
 */
class NotificationCenter(
    private val context: Context,
    private val store: SecureStore,
) {
    private val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    private val shown = mutableSetOf<String>()
    private val postedConnections = mutableMapOf<Int, String>()

    init {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel("attention", "Approvals and attention", NotificationManager.IMPORTANCE_HIGH).apply {
                    description = "A remote session needs a decision or has stopped running"
                    setShowBadge(true)
                },
            )
            manager.createNotificationChannel(
                NotificationChannel("connection", "Connection health", NotificationManager.IMPORTANCE_DEFAULT).apply {
                    description = "Remote computer reachability"
                },
            )
        }
    }

    fun notifyApproval(
        client: RemoteApi?,
        projectId: String,
        sessionId: String,
        approval: Approval,
        sessionTitle: String,
        connectionId: String? = null,
    ) {
        if (!store.notifications.value.approvals || AppVisibility.foreground) return
        val connId = connectionId ?: store.activeId.value.orEmpty()
        // Generic text only: permission resources can contain shell commands or
        // file paths, which must stay in the app rather than the notification shade.
        post(
            key = ApprovalNotification.key(approval.id),
            channel = "attention",
            title = "Approval required",
            body = "A remote session is requesting approval. Open OCX Remote to review.",
            projectId = projectId,
            sessionId = sessionId,
            connectionId = connId,
            actions = listOf(
                ApprovalAction("Allow once", "once", false),
                ApprovalAction("Always", "always", false),
                ApprovalAction("Reject", "reject", false),
            ),
        )
    }

    /**
     * Second step for an "Always" notification action. The host only receives
     * `decision=always, confirm=true` after the user taps Confirm always here.
     */
    fun notifyAlwaysConfirm(projectId: String, sessionId: String, approvalId: String, connectionId: String) {
        cancelApproval(approvalId)
        post(
            key = ApprovalNotification.confirmKey(approvalId),
            channel = "attention",
            title = "Confirm always allow?",
            body = "Tap Confirm always to grant a persistent host approval, or Cancel to keep it pending. Open OCX Remote to review the request.",
            projectId = projectId,
            sessionId = sessionId,
            connectionId = connectionId,
            actions = listOf(
                ApprovalAction("Confirm always", "always", true),
                ApprovalAction("Cancel", "dismiss", false),
            ),
        )
    }

    fun cancelApproval(approvalId: String) {
        val managerCompat = NotificationManagerCompat.from(context)
        runCatching { managerCompat.cancel(ApprovalNotification.id(approvalId)) }
        runCatching { managerCompat.cancel(ApprovalNotification.confirmId(approvalId)) }
        postedConnections.remove(ApprovalNotification.id(approvalId))
        postedConnections.remove(ApprovalNotification.confirmId(approvalId))
    }

    fun cancelApprovalConfirmation(approvalId: String) {
        runCatching { NotificationManagerCompat.from(context).cancel(ApprovalNotification.confirmId(approvalId)) }
        postedConnections.remove(ApprovalNotification.confirmId(approvalId))
    }

    /** Cancels every notification posted for a removed or expired connection. */
    fun cancelForConnection(connectionId: String) {
        if (connectionId.isBlank()) return
        val managerCompat = NotificationManagerCompat.from(context)
        val entries = postedConnections.filterValues { it == connectionId }.keys.toList()
        for (id in entries) {
            runCatching { managerCompat.cancel(id) }
            postedConnections.remove(id)
        }
    }

    fun notifyDecisionDone(decision: String, connectionId: String? = null) {
        if (!store.notifications.value.approvals) return
        val title = when (decision) {
            "reject" -> "Request declined"
            "always" -> "Always allowed"
            else -> "Request approved"
        }
        post(
            key = "decision:${System.currentTimeMillis()}",
            channel = "attention",
            title = title,
            body = "Your decision was sent to the host.",
            projectId = null,
            sessionId = null,
            connectionId = connectionId ?: store.activeId.value.orEmpty(),
        )
    }

    fun notifyCompleted(client: RemoteApi?, projectId: String, sessionId: String, sessionTitle: String) {
        if (!store.notifications.value.completed || AppVisibility.foreground) return
        post(
            key = "completed:$sessionId",
            channel = "attention",
            title = "Session finished",
            body = "The remote agent completed a task.",
            projectId = projectId,
            sessionId = sessionId,
            connectionId = store.activeId.value.orEmpty(),
        )
    }

    fun notifyFailure(client: RemoteApi?, projectId: String, sessionId: String, sessionTitle: String) {
        if (!store.notifications.value.failures || AppVisibility.foreground) return
        post(
            key = "failed:$sessionId",
            channel = "attention",
            title = "Session needs attention",
            body = "The remote agent stopped with an error.",
            projectId = projectId,
            sessionId = sessionId,
            connectionId = store.activeId.value.orEmpty(),
        )
    }

    fun notifyConnectionLost() {
        if (!store.notifications.value.connection || AppVisibility.foreground) return
        post(
            key = "connection:lost",
            channel = "connection",
            title = "Computer unreachable",
            body = "OCX Remote lost its connection. Open the app to reconnect.",
            projectId = null,
            sessionId = null,
            connectionId = store.activeId.value.orEmpty(),
        )
    }

    private data class ApprovalAction(val label: String, val decision: String, val confirmAlways: Boolean)

    private fun post(
        key: String,
        channel: String,
        title: String,
        body: String,
        projectId: String?,
        sessionId: String?,
        connectionId: String,
        actions: List<ApprovalAction> = emptyList(),
    ) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        if (!shown.add(key) && key.startsWith("connection")) return
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (projectId != null) putExtra("projectId", projectId)
            if (sessionId != null) putExtra("sessionId", sessionId)
        }
        val pending = PendingIntent.getActivity(
            context,
            key.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notificationId = key.hashCode()
        val notificationBuilder = NotificationCompat.Builder(context, channel)
            .setSmallIcon(dev.ocx.remote.R.drawable.ic_ocx)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pending)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setCategory(if (channel == "attention") NotificationCompat.CATEGORY_MESSAGE else NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
        val intentKey = if (actions.any { it.confirmAlways }) {
            ApprovalNotification.key(key.substringAfter("approval-confirm:"))
        } else {
            key
        }
        for (item in actions) {
            val actionIntent = Intent(context, ApprovalActionReceiver::class.java).apply {
                action = "dev.ocx.remote.APPROVAL_ACTION"
                if (projectId != null) putExtra("projectId", projectId)
                if (sessionId != null) putExtra("sessionId", sessionId)
                putExtra("approvalId", key.substringAfterLast(":"))
                putExtra("decision", item.decision)
                putExtra("confirmAlways", item.confirmAlways)
                putExtra("connectionId", connectionId)
            }
            val actionPending = PendingIntent.getBroadcast(
                context,
                (intentKey + item.decision + item.confirmAlways).hashCode(),
                actionIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            notificationBuilder.addAction(
                NotificationCompat.Action.Builder(android.R.drawable.ic_dialog_info, item.label, actionPending).build(),
            )
        }
        val notification = notificationBuilder.build()
        runCatching {
            NotificationManagerCompat.from(context).notify(notificationId, notification)
            if (connectionId.isNotBlank()) postedConnections[notificationId] = connectionId
        }
    }
}
