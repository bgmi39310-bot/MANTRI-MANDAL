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

/** WhatsApp ke upar ek chhota ⚡ bubble. Dabane par neeche ek panel (overlay.html) khulta hai. */
object Overlay {
    private val main = Handler(Looper.getMainLooper())
    private var wm: WindowManager? = null
    private var bubble: TextView? = null
    private var panel: FrameLayout? = null
    private var web: WebView? = null
    private var pending = JSONObject()
    private var open = false

    // Jab tak WhatsApp ki nayi activity na mile, 25 second baad bubble khud hat jata hai (doosre apps par na dikhe)
    private val hideRunnable = Runnable { removeAll() }

    fun pendingJson(): String = pending.toString()

    fun onMessage(c: Context, contact: String, text: String) {
        if (!Prefs.bubble(c) || !Settings.canDrawOverlays(c)) return
        main.post {
            pending = JSONObject().put("contact", contact).put("text", text)
            showBubble(c.applicationContext)
            if (open) pushToPanel()
        }
    }

    fun hide() { main.post { removeAll() } }
    fun collapse() { main.post { closePanel(); scheduleHide() } }

    private fun dp(c: Context, v: Int) = (v * c.resources.displayMetrics.density).toInt()

    private fun scheduleHide() {
        main.removeCallbacks(hideRunnable)
        if (!open) main.postDelayed(hideRunnable, 25_000)
    }

    private fun showBubble(ctx: Context) {
        if (wm == null) wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        scheduleHide()
        if (bubble != null) return
        val t = TextView(ctx)
        t.text = "⚡"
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

    private fun togglePanel(ctx: Context) {
        if (open) { closePanel(); scheduleHide(); return }
        open = true
        main.removeCallbacks(hideRunnable)
        val h = (ctx.resources.displayMetrics.heightPixels * 0.55f).toInt()
        val wv = WebView(ctx)
        Web.configure(wv)
        wv.addJavascriptInterface(OverlayBridge(ctx), "AndroidOverlay")
        wv.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                !Web.sameSite(ctx, request.url)
        }
        wv.setBackgroundColor(Color.WHITE)
        wv.loadUrl(Prefs.site(ctx) + "/overlay.html")
        val box = FrameLayout(ctx)
        box.addView(wv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val lp = WindowManager.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, h,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        )
        lp.gravity = Gravity.BOTTOM
        wm?.addView(box, lp)
        panel = box
        web = wv
    }

    private fun closePanel() {
        open = false
        try { panel?.let { wm?.removeView(it) } } catch (e: Exception) { }
        web?.destroy()
        panel = null
        web = null
    }

    private fun removeAll() {
        main.removeCallbacks(hideRunnable)
        closePanel()
        try { bubble?.let { wm?.removeView(it) } } catch (e: Exception) { }
        bubble = null
        WaService.forget()
    }

    private fun pushToPanel() {
        val js = "window.onWa&&onWa(" + JSONObject.quote(pending.optString("contact")) + "," +
            JSONObject.quote(pending.optString("text")) + ")"
        web?.evaluateJavascript(js, null)
    }
}

/** overlay.html ko milne wale kaam. Sirf aapki apni site ka page isse baat kar sakta hai. */
class OverlayBridge(private val c: Context) {
    @JavascriptInterface fun pending(): String = Overlay.pendingJson()
    @JavascriptInterface fun fill(text: String): Boolean = WaService.fill(text)
    @JavascriptInterface fun send(): Boolean = WaService.send()
    @JavascriptInterface fun close() { Overlay.collapse() }
    @JavascriptInterface fun openApp(text: String) {
        val i = Intent(c, MainActivity::class.java)
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        i.putExtra("text", text)
        c.startActivity(i)
    }
}
