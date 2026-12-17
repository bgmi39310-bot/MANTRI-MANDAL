package com.mantrimandal.saathi

import android.accessibilityservice.AccessibilityService
import android.annotation.TargetApi
import android.graphics.Bitmap
import android.os.Build
import android.util.Base64
import android.view.Display
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import android.content.Intent
import android.graphics.Rect
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * WhatsApp ki chat screen padhta hai. Mera Rakshak chalu ho to aapke chune hue apps ka text bhi (packageNames pakka hai, finance apps kabhi nahi).
 * - Sabse neeche ka message dost ka ho to Overlay ko batata hai.
 * - fill(): message box mein text bharta hai.
 * - send(): Send button dabata hai. Ye sirf overlay mein user ki pushti ke baad bulaya jata hai.
 *
 * WhatsApp apne view-id badal sakta hai (message_text, conversation_contact_name, entry, send).
 * Agar kisi update ke baad kaam band ho to yahi 4 naam dekhne hain.
 */
class WaService : AccessibilityService() {

    companion object {
        @Volatile private var instance: WaService? = null
        @Volatile private var lastKey = ""
        private val PKGS = setOf("com.whatsapp", "com.whatsapp.w4b")

        fun isOn(): Boolean = instance != null
        fun forget() { lastKey = "" }
        fun fill(text: String): Boolean = instance?.doFill(text) ?: false
        fun send(): Boolean = instance?.doSend() ?: false
        fun sentOk(): Boolean = instance?.entryEmpty() ?: true
        /** Screen ka chhota JPEG (base64). Android 11 se purane phone par null. */
        fun shot(cb: (String?) -> Unit) { val i = instance; if (i == null || Build.VERSION.SDK_INT < 30) cb(null) else i.takeShot(cb) }
    }

    override fun onServiceConnected() {
        instance = this
    }

    override fun onUnbind(intent: Intent?): Boolean {
        instance = null
        Overlay.hide()
        return super.onUnbind(intent)
    }

    override fun onInterrupt() {}

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        val root = rootInActiveWindow ?: return
        if (root.packageName?.toString() != pkg) return
        if (pkg in PKGS) scan(root, pkg)
        else if (pkg in Rakshak.APPS) Rakshak.onEvent(this, pkg, root)   // Mera Rakshak: sirf aapke chune apps
    }

    private fun scan(root: AccessibilityNodeInfo, pkg: String) {
        val msgs = root.findAccessibilityNodeInfosByViewId("$pkg:id/message_text")
        if (msgs.isNullOrEmpty()) return

        // Screen par sabse neeche dikhne wala message
        val r = Rect()
        val best = Rect()
        var bottom: AccessibilityNodeInfo? = null
        var bestTop = Int.MIN_VALUE
        for (n in msgs) {
            n.getBoundsInScreen(r)
            if (r.bottom > 0 && r.top > bestTop) {
                bestTop = r.top
                bottom = n
                best.set(r)
            }
        }
        val node = bottom ?: return
        val text = node.text?.toString()?.trim().orEmpty()
        if (text.isEmpty()) return

        // Aapka bheja hua message dayein taraf shuru hota hai, dost ka baayein. (Andaaza hai, phone par jaanch zaroori)
        val width = resources.displayMetrics.widthPixels
        val outgoing = best.left > width * 0.18f
        if (outgoing) {
            lastKey = ""
            Overlay.hide()
            return
        }

        val name = root.findAccessibilityNodeInfosByViewId("$pkg:id/conversation_contact_name")
            ?.firstOrNull()?.text?.toString().orEmpty()
        val key = "$name|$text"
        if (key == lastKey) return
        lastKey = key
        // Group ka andaaza: header ke neeche 'You, Ram, Shyam' jaisa list (online / last seen / typing nahi)
        val status = root.findAccessibilityNodeInfosByViewId("$pkg:id/conversation_contact_status")
            ?.firstOrNull()?.text?.toString().orEmpty()
        val group = status.contains(",") && !Regex("online|last seen|typing|ऑनलाइन", RegexOption.IGNORE_CASE).containsMatchIn(status)
        // Screen par dikh rahi pichhli baatein: kaun bola, kisne bola (group mein jawab sahi dene ke liye)
        val ctx = JSONArray()
        val names = (root.findAccessibilityNodeInfosByViewId("$pkg:id/name_in_group_tv") ?: emptyList()).mapNotNull { n ->
            val rr = Rect(); n.getBoundsInScreen(rr)
            val t = n.text?.toString()?.trim()
            if (t.isNullOrEmpty()) null else Pair(rr, t)
        }
        val rows = msgs.mapNotNull { n ->
            val rr = Rect(); n.getBoundsInScreen(rr)
            val t = n.text?.toString()?.trim().orEmpty()
            if (t.isEmpty() || rr.bottom <= 0) null else Pair(rr, t)
        }.sortedBy { it.first.top }
        for ((rr, t) in rows.takeLast(10)) {
            val out = rr.left > width * 0.18f
            val who = if (out) "" else names.filter { it.first.bottom <= rr.top + 8 && rr.top - it.first.bottom < 160 }.maxByOrNull { it.first.bottom }?.second ?: ""
            ctx.put(JSONObject().put("o", if (out) 1 else 0).put("w", who).put("x", t.take(200)))
        }
        Overlay.onMessage(applicationContext, name, text, group, ctx.toString())
    }

    private fun waRoot(): Pair<AccessibilityNodeInfo, String>? {
        val root = rootInActiveWindow ?: return null
        val pkg = root.packageName?.toString() ?: return null
        if (pkg !in PKGS) return null
        return Pair(root, pkg)
    }

    private fun doFill(text: String): Boolean {
        val (root, pkg) = waRoot() ?: return false
        val entry = root.findAccessibilityNodeInfosByViewId("$pkg:id/entry")?.firstOrNull() ?: return false
        val args = Bundle()
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        return entry.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    private fun entryEmpty(): Boolean {
        val (root, pkg) = waRoot() ?: return true
        val entry = root.findAccessibilityNodeInfosByViewId("$pkg:id/entry")?.firstOrNull() ?: return true
        // khaali box mein WhatsApp ka hint-text ("Message") aata hai; length chhoti ho to khaali maano
        val t = entry.text?.toString().orEmpty()
        return t.isBlank() || t == "Message" || entry.isShowingHintText
    }

    private fun doSend(): Boolean {
        val (root, pkg) = waRoot() ?: return false
        val entry = root.findAccessibilityNodeInfosByViewId("$pkg:id/entry")?.firstOrNull()
        if (entry?.text.isNullOrBlank()) return false   // khaali box se kuch nahi bhejna
        val send = root.findAccessibilityNodeInfosByViewId("$pkg:id/send")?.firstOrNull() ?: return false
        return send.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }

    @TargetApi(30)
    private fun takeShot(cb: (String?) -> Unit) {
        try {
            takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
                override fun onSuccess(r: ScreenshotResult) {
                    try {
                        val hb = r.hardwareBuffer
                        val bmp = Bitmap.wrapHardwareBuffer(hb, r.colorSpace)
                        hb.close()
                        val soft = bmp?.copy(Bitmap.Config.ARGB_8888, false)
                        if (soft == null) { cb(null); return }
                        val w = 480
                        val h = (soft.height * (w.toFloat() / soft.width)).toInt()
                        val sm = Bitmap.createScaledBitmap(soft, w, h, true)
                        val os = ByteArrayOutputStream()
                        sm.compress(Bitmap.CompressFormat.JPEG, 55, os)
                        cb("data:image/jpeg;base64," + Base64.encodeToString(os.toByteArray(), Base64.NO_WRAP))
                    } catch (e: Exception) { cb(null) }
                }
                override fun onFailure(errorCode: Int) { cb(null) }
            })
        } catch (e: Exception) { cb(null) }
    }
}
