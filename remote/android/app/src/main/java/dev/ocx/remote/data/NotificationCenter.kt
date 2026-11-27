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

object AppVisibility {
    @Volatile var foreground: Boolean = false
}

class NotificationCenter(
    private val context: Context,
    private val store: SecureStore,
) {
    private val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    private val shown = mutableSetOf<String>()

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

    fun notifyApproval(client: RemoteApi?, projectId: String, sessionId: String, approval: Approval, sessionTitle: String) {
        if (!store.notifications.value.approvals || AppVisibility.foreground) return
        notify(
            key = "approval:${approval.id}",
            channel = "attention",
            title = "Approval required",
            body = "A remote session is waiting for your decision.",
            projectId = projectId,
            sessionId = sessionId,
        )
    }

    fun notifyCompleted(client: RemoteApi?, projectId: String, sessionId: String, sessionTitle: String) {
        if (!store.notifications.value.completed || AppVisibility.foreground) return
        notify(
            key = "completed:$sessionId",
            channel = "attention",
            title = "Session finished",
            body = "The remote agent completed a task.",
            projectId = projectId,
            sessionId = sessionId,
        )
    }

    fun notifyFailure(client: RemoteApi?, projectId: String, sessionId: String, sessionTitle: String) {
        if (!store.notifications.value.failures || AppVisibility.foreground) return
        notify(
            key = "failed:$sessionId",
            channel = "attention",
            title = "Session needs attention",
            body = "The remote agent stopped with an error.",
            projectId = projectId,
            sessionId = sessionId,
        )
    }

    fun notifyConnectionLost() {
        if (!store.notifications.value.connection || AppVisibility.foreground) return
        notify("connection:lost", "connection", "Computer unreachable", "OCX Remote lost its connection. Open the app to reconnect.", null, null)
    }

    private fun notify(key: String, channel: String, title: String, body: String, projectId: String?, sessionId: String?) {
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
        val notification = NotificationCompat.Builder(context, channel)
            .setSmallIcon(dev.ocx.remote.R.drawable.ic_ocx)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pending)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setCategory(if (channel == "attention") NotificationCompat.CATEGORY_MESSAGE else NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .build()
        runCatching { NotificationManagerCompat.from(context).notify(key.hashCode(), notification) }
    }
}
