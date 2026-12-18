package com.mantrimandal.saathi

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import org.json.JSONObject

/**
 * WhatsApp ke upar ek chhota bubble. Message aate hi panel (overlay.html) 1 pixel ka chhupkar load hota hai
 * aur jawab pehle se taiyar kar leta hai. Bubble dabane par wahi panel seedha khul jata hai (bina intezaar).
 * Bubble ka nishan batata hai: ⏳ soch raha hai, ⚡ bina AI ke taiyar, 🤖 AI se taiyar, ❓ aapki madad chahiye.
 */
object Overlay {
    private val main = Handler(Looper.getMainLooper())
    private var wm: WindowManager? = null
    private var bubble: TextView? = null
    private var panel: FrameLayout? = null
    private var web: WebView? = null
    private var pending = JSONObject()
    private var visible = false

    // 25 second baad bubble khud hat jata hai (doosre apps par na dikhe)
    private val hideRunnable = Runnable { removeAll() }

    fun pendingJson(): String = pending.toString()
    fun pendingContact(): String = pending.optString("contact")

    fun onMessage(c: Context, contact: String, text: String, group: Boolean = false, chat: String = "[]", live: Boolean = true) {
        if (!Prefs.bubble(c) || !Settings.canDrawOverlays(c)) return
        main.post {
            val ac = c.applicationContext
            // (pehle yahan naam takra raha tha aur chat ka context panel tak kabhi nahi pahunchta tha)
            pending = JSONObject().put("contact", contact).put("text", text).put("group", group).put("live", live).put("ctx", try { org.json.JSONArray(chat) } catch (e: Exception) { org.json.JSONArray() })
            showBubble(ac)
            setState("wait")
            ensurePanel(ac)      // chhupkar load: jawab abhi se banne lagte hain
            pushToPanel()
        }
    }

    /** Notification se naya message aaya ya gaya: bubble par ginti, panel ko list bhejo. WhatsApp khula ho ya nahi. */
    fun onInboxChanged(c: Context) {
        main.post {
            val ctx = c.applicationContext
            val n = NotifService.count()
            if (n == 0) {
                if (!visible) scheduleHide()
                web?.evaluateJavascript("window.onInbox&&onInbox([])", null)
                return@post
            }
            if (!Prefs.bubble(ctx) || !Settings.canDrawOverlays(ctx)) return@post
            showBubble(ctx)
            ensurePanel(ctx)
            main.removeCallbacks(hideRunnable)
            bubble?.text = n.toString()
            web?.evaluateJavascript("window.onInbox&&onInbox(" + NotifService.listJson() + ")", null)
        }
    }

    fun hide() { main.post { removeAll() } }
    fun collapse() { main.post { hidePanel(); scheduleHide() } }

    fun setState(kind: String) {
        main.post {
            if (kind.startsWith("n:")) { bubble?.text = kind.substring(2); return@post }
            bubble?.text = when (kind) { "ai" -> "🤖"; "need" -> "❓"; "wait" -> "⏳"; "err" -> "⚠️"; else -> "⚡" }
        }
    }

    private fun dp(c: Context, v: Int) = (v * c.resources.displayMetrics.density).toInt()

    private fun scheduleHide() {
        main.removeCallbacks(hideRunnable)
        if (!visible && NotifService.count() == 0) main.postDelayed(hideRunnable, 25_000)
    }

    private fun showBubble(ctx: Context) {
        if (wm == null) wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        scheduleHide()
        if (bubble != null) return
        val t = TextView(ctx)
        t.text = "⏳"
        t.textSize = 24f
        t.gravity = Gravity.CENTER
        t.setTextColor(Color.WHITE)
        val bg = GradientDrawable()
        bg.shape = GradientDrawable.OVAL
        bg.setColor(0xFF4A3FD1.toInt())
        t.background = bg
        t.elevation = 12f
        t.setOnClickListener { togglePanel(ctx) }
        val lp = WindowManager.LayoutParams(
            dp(ctx, 52), dp(ctx, 52),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,   // WhatsApp hi active rahe taaki box mein bhar sakein
            PixelFormat.TRANSLUCENT
        )
        lp.gravity = Gravity.END or Gravity.CENTER_VERTICAL
        lp.x = dp(ctx, 6)
        wm?.addView(t, lp)
        bubble = t
    }

    private fun params(ctx: Context, shown: Boolean): WindowManager.LayoutParams {
        val h = (ctx.resources.displayMetrics.heightPixels * 0.40f).toInt()
        val flags = if (shown) WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        else WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
        // Chhupa hua panel bhi POORE naap ka rehta hai (sirf alpha 0 aur chhua nahi jata). Pehle 1 pixel ka tha,
        // isliye page 1 pixel chaude par load hokar khulne par bahut bada text dikhta tha.
        val lp = WindowManager.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            h,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            flags,
            PixelFormat.TRANSLUCENT
        )
        lp.gravity = Gravity.TOP   // upar: neeche ka message box aur chat dikhte rahein
        lp.alpha = if (shown) 1f else 0f
        return lp
    }

    /** Panel ek baar banta hai (1 pixel, chhupa hua) aur page load karta hai. */
    private fun ensurePanel(ctx: Context) {
        if (panel != null) return
        if (wm == null) wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val wv = WebView(ctx)
        Web.configure(wv)
        wv.settings.textZoom = 100   // phone ki "font size" badi hone par bhi panel ka text bada na ho
        wv.addJavascriptInterface(OverlayBridge(ctx), "AndroidOverlay")
        wv.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                !Web.sameSite(ctx, request.url)
        }
        wv.setBackgroundColor(Color.WHITE)
        wv.loadUrl(Prefs.site(ctx) + "/overlay.html")
        val box = FrameLayout(ctx)
        box.addView(wv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        wm?.addView(box, params(ctx, false))
        panel = box
        web = wv
    }

    private fun togglePanel(ctx: Context) {
        if (visible) { hidePanel(); scheduleHide(); return }
        ensurePanel(ctx)
        val box = panel ?: return
        visible = true
        main.removeCallbacks(hideRunnable)
        try { wm?.updateViewLayout(box, params(ctx, true)) } catch (e: Exception) { }
    }

    /** Panel band karta hai par page zinda rehta hai (agla message turant). */
    private fun hidePanel() {
        visible = false
        val box = panel ?: return
        try { wm?.updateViewLayout(box, params(box.context, false)) } catch (e: Exception) { }
    }

    private fun removeAll() {
        main.removeCallbacks(hideRunnable)
        visible = false
        try { panel?.let { wm?.removeView(it) } } catch (e: Exception) { }
        web?.destroy()
        panel = null
        web = null
        try { bubble?.let { wm?.removeView(it) } } catch (e: Exception) { }
        bubble = null
        WaService.forget()
    }

    /** Screenshot: panel aur bubble ek pal chhupate hain, screen ka chhota JPEG lete hain, phir wapas laate hain. */
    fun shot() {
        main.post {
            val ctx = panel?.context ?: bubble?.context ?: return@post
            val wasVisible = visible
            if (wasVisible) hidePanel()
            bubble?.visibility = android.view.View.INVISIBLE
            main.postDelayed({
                WaService.shot { data ->
                    main.post {
                        bubble?.visibility = android.view.View.VISIBLE
                        if (wasVisible) {
                            visible = true
                            panel?.let { try { wm?.updateViewLayout(it, params(ctx, true)) } catch (e: Exception) { } }
                        }
                        val js = "window.onShot&&onShot(" + (if (data == null) "null" else JSONObject.quote(data)) + ")"
                        web?.evaluateJavascript(js, null)
                    }
                }
            }, 350)
        }
    }

    private fun pushToPanel() {
        val js = "window.onWa&&onWa(" + JSONObject.quote(pending.optString("contact")) + "," +
            JSONObject.quote(pending.optString("text")) + "," + pending.optBoolean("group") + "," +
            (pending.optJSONArray("ctx")?.toString() ?: "[]") + "," + pending.optBoolean("live", true) + ")"
        web?.evaluateJavascript(js, null)
    }
}

/** overlay.html ko milne wale kaam. Sirf aapki apni site ka page isse baat kar sakta hai. */
class OverlayBridge(private val c: Context) {
    @JavascriptInterface fun pending(): String = Overlay.pendingJson()
    @JavascriptInterface fun fill(text: String): Boolean = WaService.fill(text)
    @JavascriptInterface fun send(): Boolean = WaService.send()
    @JavascriptInterface fun why(): String = WaService.lastErr
    /** Panel se "Yaad dilao": Mera Din ka alarm lagao (sirf is phone par). */
    @JavascriptInterface fun remind(id: String, at: String, title: String, body: String, daily: Boolean) { val t = at.toLongOrNull() ?: return; Reminder.schedule(c.applicationContext, id.take(40), t, title.take(80), body.take(160), daily) }
    @JavascriptInterface fun sent(): Boolean = WaService.sentOk()
    @JavascriptInterface fun close() { Overlay.collapse() }
    @JavascriptInterface fun status(kind: String) { Overlay.setState(kind) }
    @JavascriptInterface fun shot() { Overlay.shot() }
    @JavascriptInterface fun inbox(): String = NotifService.listJson()
    @JavascriptInterface fun reply(id: String, text: String): Boolean = NotifService.reply(c, id, text)
    @JavascriptInterface fun openApp(text: String) {
        val i = Intent(c, MainActivity::class.java)
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        i.putExtra("text", text)
        c.startActivity(i)
    }
}
