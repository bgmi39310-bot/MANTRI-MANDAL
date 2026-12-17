package com.mantrimandal.saathi

import android.app.Notification
import android.app.RemoteInput
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

/**
 * WhatsApp ke notification padhta hai (sirf WhatsApp ke) taaki WhatsApp khole bina pata rahe ki kis dost ne kya bheja,
 * aur aapke chune jawab ko notification ke "Reply" button se bhej sake.
 * Kuch bhi save nahi hota: list sirf memory mein rehti hai aur notification hatte hi hat jati hai.
 * Bhejna sirf tab hota hai jab aap panel mein jawab chun kar "Bhejo" dabate ho.
 */
class NotifService : NotificationListenerService() {

    class Item(
        val key: String, val name: String, val sender: String, val text: String, val group: Boolean,
        val time: Long, val ctx: JSONArray, val action: Notification.Action
    )

    companion object {
        private val PKGS = setOf("com.whatsapp", "com.whatsapp.w4b")
        private val items = LinkedHashMap<String, Item>()
        @Volatile var instance: NotifService? = null

        fun count(): Int = synchronized(items) { items.size }

        fun listJson(): String {
            val a = JSONArray()
            synchronized(items) {
                for (it in items.values.sortedByDescending { it.time }) {
                    a.put(JSONObject().put("id", it.key).put("name", it.name).put("sender", it.sender).put("text", it.text)
                        .put("group", it.group).put("t", it.time).put("ctx", it.ctx))
                }
            }
            return a.toString()
        }

        fun isOn(c: Context): Boolean {
            val s = Settings.Secure.getString(c.contentResolver, "enabled_notification_listeners") ?: return false
            return s.contains(c.packageName)
        }

        /** Notification ke Reply button se jawab bhejta hai. WhatsApp khulta nahi. */
        fun reply(c: Context, key: String, text: String): Boolean {
            val it = synchronized(items) { items[key] } ?: return false
            if (text.isBlank()) return false
            val ri = it.action.remoteInputs?.firstOrNull() ?: return false
            return try {
                val intent = Intent()
                val b = Bundle()
                b.putCharSequence(ri.resultKey, text)
                RemoteInput.addResultsToIntent(it.action.remoteInputs, intent, b)
                it.action.actionIntent.send(c, 0, intent)
                synchronized(items) { items.remove(key) }
                Overlay.onInboxChanged(c)
                true
            } catch (e: Exception) { false }
        }
    }

    override fun onListenerConnected() { instance = this }
    override fun onListenerDisconnected() { instance = null }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val s = sbn ?: return
        if (s.packageName !in PKGS) return
        val n = s.notification ?: return
        if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        val reply = n.actions?.firstOrNull { a -> a.remoteInputs?.isNotEmpty() == true } ?: return   // Reply button wala hi
        val ex = n.extras
        val group = ex.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false)
        val title = (ex.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE) ?: ex.getCharSequence(Notification.EXTRA_TITLE))?.toString().orEmpty()
        // MessagingStyle: pichhle kuch messages (kaun, kya)
        val ctx = JSONArray()
        var lastText = ""
        var lastSender = ""
        val raw = ex.getParcelableArray(Notification.EXTRA_MESSAGES)
        if (raw != null) {
            for (p in raw.takeLast(6)) {
                val b = p as? Bundle ?: continue
                val t = b.getCharSequence("text")?.toString().orEmpty()
                val snd = (b.getCharSequence("sender") ?: b.getBundle("sender_person")?.getCharSequence("name"))?.toString().orEmpty()
                if (t.isBlank()) continue
                ctx.put(JSONObject().put("o", 0).put("w", snd).put("x", t.take(200)))
                lastText = t; lastSender = snd
            }
        }
        if (lastText.isBlank()) {
            lastText = ex.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
            if (lastText.isBlank()) return
            ctx.put(JSONObject().put("o", 0).put("w", "").put("x", lastText.take(200)))
        }
        // "N new messages" jaise summary text par jawab nahi banana
        if (Regex("^\\d+ (new )?messages?").containsMatchIn(lastText)) return
        val name = if (title.isNotBlank()) title else lastSender
        synchronized(items) {
            items[s.key] = Item(s.key, name, lastSender, lastText.take(400), group, System.currentTimeMillis(), ctx, reply)
        }
        Overlay.onInboxChanged(applicationContext)
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        val s = sbn ?: return
        if (s.packageName !in PKGS) return
        val had = synchronized(items) { items.remove(s.key) != null }
        if (had) Overlay.onInboxChanged(applicationContext)
    }
}
