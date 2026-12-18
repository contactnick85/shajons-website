package com.shajons.app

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
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** Receives push messages (new job openings for everyone, new applications for the owner). */
class PushService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        // Owners re-register in the app; nothing to do for visitors.
        val pw = Prefs.password(this)
        if (pw.isNotBlank()) Push.registerOwner(this, pw)
    }

    override fun onMessageReceived(m: RemoteMessage) {
        val d = m.data
        val title = d["title"] ?: m.notification?.title ?: "Shajons"
        val body = d["body"] ?: m.notification?.body ?: ""
        val open = d["type"] ?: "jobs"
        Push.ensureChannel(this)
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val i = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("open", open)
        val pi = PendingIntent.getActivity(this, open.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(this, Push.CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true).setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_HIGH).build()
        NotificationManagerCompat.from(this).notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), n)
    }
}

object Push {
    const val CHANNEL = "shajons_updates"

    fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "Shajons updates", NotificationManager.IMPORTANCE_HIGH))
        }
    }

    /** True when the app was built with a Firebase config file. Without it the app works, just without push. */
    fun available(ctx: Context) = try { FirebaseApp.getApps(ctx).isNotEmpty() } catch (e: Exception) { false }

    /** Everyone gets "new job opening" alerts. */
    fun subscribeOpenings(ctx: Context) {
        if (!available(ctx)) return
        try { FirebaseMessaging.getInstance().subscribeToTopic("openings") } catch (e: Exception) { /* ignore */ }
    }

    /** The owner's phone also gets an alert for each new application and inquiry. */
    fun registerOwner(ctx: Context, password: String) {
        if (!available(ctx)) return
        try {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { t ->
                Thread { try { kotlinx.coroutines.runBlocking { Api.admin(password, "push.register") { put("token", t) } } } catch (e: Exception) { /* retried at next sign-in */ } }.start()
            }
        } catch (e: Exception) { /* ignore */ }
    }

    fun unregisterOwner(ctx: Context, password: String) {
        if (!available(ctx)) return
        try {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { t ->
                Thread { try { kotlinx.coroutines.runBlocking { Api.admin(password, "push.unregister") { put("token", t) } } } catch (e: Exception) { /* ignore */ } }.start()
            }
        } catch (e: Exception) { /* ignore */ }
    }
}
