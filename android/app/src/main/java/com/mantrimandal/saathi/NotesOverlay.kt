package com.mantrimandal.saathi

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import org.json.JSONObject
import java.io.File

/**
 * Reel notes: Instagram khulte hi bubble 📚 aata hai (WhatsApp wale bubble se alag, baayein taraf).
 * Dabane par chhoti window (notes.html) khulti hai. "Screen dekho" dabane par window ek pal chhupti hai,
 * screen ka bada JPEG leti hai aur wapas aati hai. AI tabhi chalta hai jab aap "Notes banao" dabao (notes.js mein).
 * Bubble sirf tab dikhta hai jab Instagram upar ho; doosre app par jaate hi 8 second mein hat jata hai.
 */
object NotesOverlay {
    private const val IG = "com.instagram.android"
    private val main = Handler(Looper.getMainLooper())
    private var wm: WindowManager? = null
    @Volatile private var bubble: TextView? = null
    private var panel: FrameLayout? = null
    private var web: WebView? = null
    private var visible = false
    private var miss = 0

    private val watch = object : Runnable {
        override fun run() {
            val p = WaService.activePkg()
            if (p == IG || p.isEmpty() || visible) miss = 0 else miss++   // window khuli ho to bubble mat hatao (pakdi screens na jayein)
            if (miss >= 2) { removeAll(); return }
            main.postDelayed(this, 4000)
        }
    }

    /** WaService har Instagram event par bulata hai; bubble pehle se ho to kuch nahi karta. */
    fun onInstagram(c: Context) {
        if (bubble != null) { miss = 0; return }
        if (!Prefs.notes(c) || !Settings.canDrawOverlays(c)) return
        main.post {
            miss = 0
            if (bubble != null) return@post
            showBubble(c.applicationContext)
            main.removeCallbacks(watch)
            main.postDelayed(watch, 4000)
        }
    }

    fun hide() { main.post { removeAll() } }
    fun collapse() { main.post { hidePanel() } }

    private fun dp(c: Context, v: Int) = (v * c.resources.displayMetrics.density).toInt()

    private fun showBubble(ctx: Context) {
        if (wm == null) wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        if (bubble != null) return
        val t = TextView(ctx)
        t.text = "📚"
        t.textSize = 22f
        t.gravity = Gravity.CENTER
        t.setTextColor(Color.WHITE)
        t.contentDescription = "Reel notes"
        val bg = GradientDrawable()
        bg.shape = GradientDrawable.OVAL
        bg.setColor(0xFF1B7F5C.toInt())
        t.background = bg
        t.elevation = 12f
        val lp = WindowManager.LayoutParams(
            dp(ctx, 48), dp(ctx, 48),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        )
        lp.gravity = Gravity.START or Gravity.CENTER_VERTICAL   // Instagram ke like/share button daayein hote hain
        lp.x = dp(ctx, 4)
        // thoda ghasitne par bubble khiskta hai; sirf tap par window khulti/band hoti hai
        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false
        t.setOnTouchListener { v, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = lp.x; startY = lp.y; moved = false; true }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (e.rawX - downX).toInt(); val dy = (e.rawY - downY).toInt()
                    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) moved = true
                    if (moved) { lp.x = startX + dx; lp.y = startY + dy; try { wm?.updateViewLayout(v, lp) } catch (ex: Exception) { } }
                    true
                }
                MotionEvent.ACTION_UP -> { if (!moved) togglePanel(ctx); true }
                else -> false
            }
        }
        try { wm?.addView(t, lp); bubble = t } catch (e: Exception) { }
    }

    private fun params(ctx: Context, shown: Boolean): WindowManager.LayoutParams {
        val h = (ctx.resources.displayMetrics.heightPixels * 0.46f).toInt()
        val flags = if (shown) WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        else WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
        val lp = WindowManager.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, flags, PixelFormat.TRANSLUCENT)
        lp.gravity = Gravity.BOTTOM   // reel upar dikhti rahe
        lp.alpha = if (shown) 1f else 0f
        return lp
    }

    private fun ensurePanel(ctx: Context) {
        if (panel != null) return
        if (wm == null) wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val wv = WebView(ctx)
        Web.configure(wv)
        wv.settings.textZoom = 100
        wv.addJavascriptInterface(NotesBridge(ctx.applicationContext, true), "AndroidNotes")
        wv.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = !Web.sameSite(ctx, request.url)
        }
        wv.setBackgroundColor(Color.WHITE)
        wv.loadUrl(Prefs.site(ctx) + "/notes.html?o=1")
        val box = FrameLayout(ctx)
        box.addView(wv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        try { wm?.addView(box, params(ctx, false)); panel = box; web = wv } catch (e: Exception) { wv.destroy() }
    }

    private fun togglePanel(ctx: Context) {
        if (visible) { hidePanel(); return }
        ensurePanel(ctx)
        val box = panel ?: return
        visible = true
        try { wm?.updateViewLayout(box, params(ctx, true)) } catch (e: Exception) { }
    }

    /** Window band hoti hai par page zinda rehta hai: pakdi hui screens bachi rehti hain. */
    private fun hidePanel() {
        visible = false
        val box = panel ?: return
        try { wm?.updateViewLayout(box, params(box.context, false)) } catch (e: Exception) { }
    }

    private fun removeAll() {
        main.removeCallbacks(watch)
        visible = false
        try { panel?.let { wm?.removeView(it) } } catch (e: Exception) { }
        web?.destroy()
        panel = null
        web = null
        try { bubble?.let { wm?.removeView(it) } } catch (e: Exception) { }
        bubble = null
    }

    /** Window aur bubble ek pal chhupte hain, bada JPEG (1080 chaudai) lete hain, phir wapas aate hain. */
    fun shot() {
        main.post {
            val ctx = panel?.context ?: bubble?.context ?: return@post
            val wasVisible = visible
            if (wasVisible) hidePanel()
            bubble?.visibility = View.INVISIBLE
            main.postDelayed({
                WaService.shot(1080, 82) { data ->
                    main.post {
                        bubble?.visibility = View.VISIBLE
                        if (wasVisible) {
                            visible = true
                            panel?.let { try { wm?.updateViewLayout(it, params(ctx, true)) } catch (e: Exception) { } }
                        }
                        web?.evaluateJavascript("window.onShot&&onShot(" + (if (data == null) "null" else JSONObject.quote(data)) + ")", null)
                    }
                }
            }, 350)
        }
    }
}

/** PDF ko Documents/Mantri Notes mein rakhna (Android 10+ par bina kisi permission ke), kholna aur share karna. */
object NotesFiles {
    private const val REL = "Documents/Mantri Notes/"

    fun save(c: Context, name: String, bytes: ByteArray): String {
        var safe = name.replace(Regex("[^\\p{L}\\p{N}\\p{M}._ -]"), "_").take(80)
        if (!safe.endsWith(".pdf")) safe += ".pdf"
        if (Build.VERSION.SDK_INT >= 29) {
            val cr = c.contentResolver
            val col = MediaStore.Files.getContentUri("external")
            var uri: Uri? = null
            cr.query(col, arrayOf(MediaStore.MediaColumns._ID), MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.RELATIVE_PATH + "=?", arrayOf(safe, REL), null)?.use {
                if (it.moveToFirst()) uri = ContentUris.withAppendedId(col, it.getLong(0))
            }
            if (uri == null) {
                val v = ContentValues()
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, safe)
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf")
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, REL)
                uri = cr.insert(col, v)
            }
            val u = uri ?: return ""
            val os = cr.openOutputStream(u, "wt") ?: return ""
            os.use { it.write(bytes) }
            return u.toString()
        }
        // Android 9 ya purana: app ka apna Documents folder (Files app mein Android/data ke andar)
        val dir = File(c.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS), "Mantri Notes")
        dir.mkdirs()
        val f = File(dir, safe)
        f.writeBytes(bytes)
        return "file://" + f.absolutePath
    }

    fun open(c: Context, uri: String): Boolean {
        if (!uri.startsWith("content://")) return false
        return try {
            val i = Intent(Intent.ACTION_VIEW)
            i.setDataAndType(Uri.parse(uri), "application/pdf")
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            c.startActivity(i)
            true
        } catch (e: Exception) { false }
    }

    fun share(c: Context, uri: String): Boolean {
        if (!uri.startsWith("content://")) return false
        return try {
            val i = Intent(Intent.ACTION_SEND)
            i.type = "application/pdf"
            i.putExtra(Intent.EXTRA_STREAM, Uri.parse(uri))
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            val ch = Intent.createChooser(i, "PDF bhejo / Samsung Notes mein kholo")
            ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            c.startActivity(ch)
            true
        } catch (e: Exception) { false }
    }
}

/** notes.html ko milne wale kaam. overlay=true sirf Instagram ke upar wali window ke liye (screen wahi le sakti hai). */
class NotesBridge(private val c: Context, private val overlay: Boolean) {
    @JavascriptInterface fun shot() { if (overlay) NotesOverlay.shot() }
    @JavascriptInterface fun close() { if (overlay) NotesOverlay.collapse() }
    @JavascriptInterface fun save(name: String, b64: String): String = try { NotesFiles.save(c, name, Base64.decode(b64, Base64.DEFAULT)) } catch (e: Exception) { "" }
    @JavascriptInterface fun open(uri: String): Boolean = NotesFiles.open(c, uri)
    @JavascriptInterface fun share(uri: String): Boolean = NotesFiles.share(c, uri)
    @JavascriptInterface fun status(): String = JSONObject().put("on", Prefs.notes(c)).toString()
    @JavascriptInterface fun setOn(on: Boolean) { Prefs.setNotes(c, on); if (!on) NotesOverlay.hide() }
}
