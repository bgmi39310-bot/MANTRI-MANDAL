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
import android.os.Handler
import android.os.Looper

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
        @Volatile var lastErr = ""      // fill/send fail hone ka karan: "chat" (doosri chat khuli hai) ya "box"
        fun fill(text: String): Boolean = instance?.doFill(text) ?: false
        fun send(): Boolean = instance?.doSend() ?: false
        fun sentOk(): Boolean = instance?.entryEmpty() ?: true
        /** Screen ka chhota JPEG (base64). Android 11 se purane phone par null. */
        fun shot(w: Int = 480, q: Int = 55, cb: (String?) -> Unit) { val i = instance; if (i == null || Build.VERSION.SDK_INT < 30) cb(null) else i.takeShot(w, q, cb) }
        /** Abhi kaun sa app upar hai (pata na chale to khaali). Reel notes ka bubble isse hatta hai. */
        fun activePkg(): String = try { instance?.rootInActiveWindow?.packageName?.toString() ?: "" } catch (e: Exception) { "" }
    }

    override fun onServiceConnected() {
        instance = this
    }

    override fun onUnbind(intent: Intent?): Boolean {
        instance = null
        Overlay.hide()
        NotesOverlay.hide()
        return super.onUnbind(intent)
    }

    override fun onInterrupt() {}

    private val main = Handler(Looper.getMainLooper())
    private var lastScroll = 0L
    private var candKey = ""
    private var candAt = 0L
    private var candLive = false
    private var curChat = ""

    /** Khuli hui chat ka naam. WhatsApp ke alag-alag version/group mein view-id alag ho sakta hai, isliye kai try karte hain. */
    private fun chatName(root: AccessibilityNodeInfo, pkg: String): String {
        for (id in arrayOf("conversation_contact_name", "conversation_title", "toolbar_title")) {
            val t = root.findAccessibilityNodeInfosByViewId("$pkg:id/$id")?.firstOrNull()?.text?.toString()?.trim()
            if (!t.isNullOrEmpty()) return t
        }
        return ""
    }
    private fun sameName(a: String, b: String) = a.trim().equals(b.trim(), ignoreCase = true)
    private var stableKey = ""      // chat ka aakhri message jo bottom par tika dikha (naam|text), ya "out|naam" jab aapne bheja
    private var stableAt = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg == "com.instagram.android") NotesOverlay.onInstagram(applicationContext)   // Reel notes ka bubble
        // Scroll karte samay purane message bottom par aate hain: unka jawab banana nahi hai.
        if (pkg in PKGS && event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) { lastScroll = System.currentTimeMillis(); return }
        val root = rootInActiveWindow ?: return
        if (root.packageName?.toString() != pkg) return
        if (pkg in PKGS) {
            // Doosre dost ki chat khuli: pehle dost ke sujhav aur bubble hata do (warna uska jawab is chat mein bhar jata tha)
            val nm = chatName(root, pkg)
            if (nm.isNotEmpty() && !sameName(nm, curChat)) {
                val old = curChat; curChat = nm
                if (old.isNotEmpty()) { lastKey = ""; candKey = ""; stableKey = ""; Overlay.hide() }
            }
            scan(root, pkg)
        }
        else if (pkg in Rakshak.APPS) Rakshak.onEvent(this, pkg, root)   // Mera Rakshak: sirf aapke chune apps
    }

    private class Row(val r: Rect, val text: String, val out: Boolean, val who: String)

    /**
     * Screen par dikhne wale saare message, upar se neeche. Aapka bheja hua aur dost ka alag pehchanne ke liye:
     * (1) us message ke paas 'status' (tick) ho to aapka; (2) time ('date') ka kinara dayein ho to aapka;
     * (3) kuch na mile to message ka baayan kinara (andaaza, tablet par bhi chale isliye bada hissa chhoda).
     */
    private fun readRows(root: AccessibilityNodeInfo, pkg: String): List<Row> {
        val width = resources.displayMetrics.widthPixels
        fun boxes(id: String): List<Rect> = (root.findAccessibilityNodeInfosByViewId("$pkg:id/$id") ?: emptyList()).map { n -> Rect().also { n.getBoundsInScreen(it) } }
        val ticks = boxes("status")
        val dates = boxes("date")
        val names = (root.findAccessibilityNodeInfosByViewId("$pkg:id/name_in_group_tv") ?: emptyList()).mapNotNull { n ->
            val rr = Rect(); n.getBoundsInScreen(rr)
            val t = n.text?.toString()?.trim()
            if (t.isNullOrEmpty()) null else Pair(rr, t)
        }
        val raw = (root.findAccessibilityNodeInfosByViewId("$pkg:id/message_text") ?: emptyList()).mapNotNull { n ->
            val rr = Rect(); n.getBoundsInScreen(rr)
            val t = n.text?.toString()?.trim().orEmpty()
            if (t.isEmpty() || rr.bottom <= 0) null else Pair(rr, t)
        }.sortedBy { it.first.top }
        return raw.mapIndexed { i, (rr, t) ->
            val limit = if (i + 1 < raw.size) raw[i + 1].first.top - 4 else Int.MAX_VALUE
            val mine = { b: Rect -> b.top >= rr.top - 8 && b.top < limit }
            val tick = ticks.any(mine)
            val date = dates.filter(mine).maxOfOrNull { it.right }
            val out = when {
                tick -> true
                date != null -> date > width * 0.90f || rr.left > width * 0.30f
                else -> rr.left > width * 0.18f
            }
            val who = if (out) "" else names.filter { it.first.bottom <= rr.top + 8 && rr.top - it.first.bottom < 160 }.maxByOrNull { it.first.bottom }?.second ?: ""
            Row(rr, t, out, who)
        }
    }

    /** Message list upar ki taraf scroll hui hai? (neeche aur message baaki hain). Tab ka bottom message "naya" nahi hai. */
    private fun scrolledUp(n: AccessibilityNodeInfo): Boolean {
        var p = n.parent
        var hops = 0
        while (p != null && hops < 8) {
            if (p.isScrollable) return p.actionList.any { it.id == AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_DOWN.id }
            p = p.parent; hops++
        }
        return false
    }

    private fun scan(root: AccessibilityNodeInfo, pkg: String) {
        val rows = readRows(root, pkg)
        if (rows.isEmpty()) return
        val last = rows.last()
        // Sabse neeche ka message aapka ho to kuch nahi karna (aap jawab de chuke ho)
        if (last.out) {
            lastKey = ""; candKey = ""
            stableKey = "out|" + chatName(root, pkg)
            stableAt = System.currentTimeMillis()
            Overlay.hide(); return
        }

        val name = chatName(root, pkg)
        val key = "$name|${last.text}"
        if (key == lastKey) { stableKey = key; stableAt = System.currentTimeMillis(); return }

        // Scroll abhi hui ya list upar ki taraf hai: ye purana message hai, jawab nahi banana
        val now = System.currentTimeMillis()
        if (now - lastScroll < 1200) { main.postDelayed({ rootInActiveWindow?.let { r -> if (r.packageName?.toString() == pkg) scan(r, pkg) } }, 1300); return }
        val bottomNode = (root.findAccessibilityNodeInfosByViewId("$pkg:id/message_text") ?: emptyList()).firstOrNull()
        if (bottomNode != null && scrolledUp(bottomNode)) return

        // Naya message tabhi maano jab wo ~0.8 second tak wahi bottom par tika rahe (scroll/animation mein chhalak na jaye)
        if (key != candKey) {
            candKey = key; candAt = now
            // "Live" = isi chat mein abhi (10 min ke andar) pichhla message dekha tha aur ab naya aaya.
            // Chat pehli baar kholne ya purane message dekhne par live nahi: tab AI apne aap nahi bulaya jata.
            val chatName = key.substringBefore("|")
            candLive = stableKey.isNotEmpty() && (stableKey.startsWith("$chatName|") || stableKey == "out|$chatName") && stableKey != key && now - stableAt < 600_000
            main.postDelayed({ rootInActiveWindow?.let { r -> if (r.packageName?.toString() == pkg) scan(r, pkg) } }, 850)
            return
        }
        if (now - candAt < 700) return
        lastKey = key; stableKey = key; stableAt = now

        // Group ka andaaza: header ke neeche 'You, Ram, Shyam' jaisa list (online / last seen / typing nahi)
        val status = root.findAccessibilityNodeInfosByViewId("$pkg:id/conversation_contact_status")
            ?.firstOrNull()?.text?.toString().orEmpty()
        val group = rows.any { !it.out && it.who.isNotEmpty() } ||      // group mein dost ke message ke upar bhejne wale ka naam hota hai
            (status.contains(",") && !Regex("online|last seen|typing|ऑनलाइन", RegexOption.IGNORE_CASE).containsMatchIn(status))
        // Screen par dikh rahi pichhli baatein (dono taraf ki): kaun bola, kisne bola
        val ctx = JSONArray()
        for (row in rows.takeLast(12)) ctx.put(JSONObject().put("o", if (row.out) 1 else 0).put("w", row.who).put("x", row.text.take(200)))
        Overlay.onMessage(applicationContext, name, last.text, group, ctx.toString(), candLive)
    }

    private fun waRoot(): Pair<AccessibilityNodeInfo, String>? {
        val root = rootInActiveWindow ?: return null
        val pkg = root.packageName?.toString() ?: return null
        if (pkg !in PKGS) return null
        return Pair(root, pkg)
    }

    /** Jis chat ke liye sujhav bane the wahi chat khuli hai? (naam ho to milao) */
    private fun chatMatches(root: AccessibilityNodeInfo, pkg: String): Boolean {
        val want = Overlay.pendingContact(); val now = chatName(root, pkg)
        return want.isBlank() || now.isBlank() || sameName(want, now)
    }

    private fun doFill(text: String): Boolean {
        val (root, pkg) = waRoot() ?: return false
        if (!chatMatches(root, pkg)) { lastErr = "chat"; return false }
        lastErr = "box"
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
        if (!chatMatches(root, pkg)) { lastErr = "chat"; return false }   // doosre dost ko galat jawab kabhi nahi
        val entry = root.findAccessibilityNodeInfosByViewId("$pkg:id/entry")?.firstOrNull()
        if (entry?.text.isNullOrBlank()) return false   // khaali box se kuch nahi bhejna
        val send = root.findAccessibilityNodeInfosByViewId("$pkg:id/send")?.firstOrNull() ?: return false
        return send.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }

    @TargetApi(30)
    private fun takeShot(width: Int, quality: Int, cb: (String?) -> Unit) {
        try {
            takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
                override fun onSuccess(r: ScreenshotResult) {
                    try {
                        val hb = r.hardwareBuffer
                        val bmp = Bitmap.wrapHardwareBuffer(hb, r.colorSpace)
                        hb.close()
                        val soft = bmp?.copy(Bitmap.Config.ARGB_8888, false)
                        if (soft == null) { cb(null); return }
                        val w = minOf(width, soft.width)
                        val h = (soft.height * (w.toFloat() / soft.width)).toInt()
                        val sm = if (w == soft.width) soft else Bitmap.createScaledBitmap(soft, w, h, true)
                        val os = ByteArrayOutputStream()
                        sm.compress(Bitmap.CompressFormat.JPEG, quality, os)
                        cb("data:image/jpeg;base64," + Base64.encodeToString(os.toByteArray(), Base64.NO_WRAP))
                    } catch (e: Exception) { cb(null) }
                }
                override fun onFailure(errorCode: Int) { cb(null) }
            })
        } catch (e: Exception) { cb(null) }
    }
}
