package com.mantrimandal.saathi

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

/**
 * Mera Din ke yaad dilane wale (subah ka plan, shaam ka check-in, aapke apne reminder).
 * Sirf is phone par, Prefs mein. AlarmManager se bajte hain, app band ho tab bhi. Phone restart ke baad dobara lag jate hain.
 */
object Reminder {
    private const val CH = "mm_din"

    private fun all(c: Context): JSONObject = try { JSONObject(Prefs.rem(c)) } catch (e: Exception) { JSONObject() }

    fun schedule(c: Context, id: String, at: Long, title: String, body: String, daily: Boolean) {
        val m = all(c)
        m.put(id, JSONObject().put("at", at).put("t", title.take(80)).put("b", body.take(160)).put("d", daily))
        Prefs.setRem(c, m.toString())
        arm(c, id, at)
    }

    fun cancel(c: Context, id: String) {
        val m = all(c); m.remove(id); Prefs.setRem(c, m.toString())
        (c.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pi(c, id))
    }

    fun rearmAll(c: Context) {
        val m = all(c); val now = System.currentTimeMillis()
        for (id in m.keys().asSequence().toList()) {
            val e = m.getJSONObject(id); var at = e.getLong("at")
            if (at <= now) { if (e.optBoolean("d")) { while (at <= now) at += 86_400_000L; e.put("at", at) } else { m.remove(id); continue } }
            arm(c, id, at)
        }
        Prefs.setRem(c, m.toString())
    }

    private fun pi(c: Context, id: String): PendingIntent =
        PendingIntent.getBroadcast(c, id.hashCode(), Intent(c, ReminderReceiver::class.java).putExtra("id", id), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    // setAndAllowWhileIdle: exact-alarm ki khaas ijazat nahi chahiye; kuch minute aage-peechhe ho sakta hai
    private fun arm(c: Context, id: String, at: Long) {
        (c.getSystemService(Context.ALARM_SERVICE) as AlarmManager).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(c, id))
    }

    fun fire(c: Context, id: String) {
        val m = all(c); val e = m.optJSONObject(id) ?: return
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(CH, "Mera Din", NotificationManager.IMPORTANCE_HIGH))
        val open = PendingIntent.getActivity(c, id.hashCode(), Intent(c, MainActivity::class.java).putExtra("go", "din").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = android.app.Notification.Builder(c, CH).setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle(e.optString("t")).setContentText(e.optString("b")).setContentIntent(open).setAutoCancel(true).build()
        try { nm.notify(id.hashCode(), n) } catch (ex: SecurityException) { /* notification ijazat nahi */ }
        if (e.optBoolean("d")) { var at = e.getLong("at"); val now = System.currentTimeMillis(); while (at <= now) at += 86_400_000L; e.put("at", at); m.put(id, e); Prefs.setRem(c, m.toString()); arm(c, id, at) }
        else { m.remove(id); Prefs.setRem(c, m.toString()) }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_BOOT_COMPLETED) Reminder.rearmAll(c) else i.getStringExtra("id")?.let { Reminder.fire(c, it) }
    }
}
