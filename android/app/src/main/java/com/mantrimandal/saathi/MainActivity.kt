package com.mantrimandal.saathi

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast
import org.json.JSONObject

/** Share ki hui PDF ka intezaar karti jagah (page Bridge.sharedPdf se ek baar le leta hai) */
object Shared { @Volatile var uri: Uri? = null; @Volatile var name: String = "" }

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var picker: ValueCallback<Array<Uri>>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)
        Web.configure(web)
        web.addJavascriptInterface(Bridge(this), "Android")
        web.addJavascriptInterface(NotesBridge(applicationContext, false), "AndroidNotes")   // Reel notes: PDF kholna/share, bubble chalu-band
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (Web.sameSite(this@MainActivity, request.url)) return false
                // wa.me jaise bahari link (WhatsApp wagairah) app ke bahar khulte hain
                try { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Ye link khul nahi paya", Toast.LENGTH_SHORT).show()
                }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            // <input type=file> (jaise Sir ki PDF chuno) ke liye file chunne wali screen
            override fun onShowFileChooser(w: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                picker?.onReceiveValue(null); picker = cb
                return try {
                    val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    val t = p.acceptTypes?.firstOrNull { it.contains("/") } ?: "*/*"
                    i.type = t
                    if (p.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    startActivityForResult(Intent.createChooser(i, if (t.startsWith("image")) "Photos chuno" else "PDF chuno"), 41); true
                } catch (e: Exception) { picker = null; cb.onReceiveValue(null); false }
            }
        }
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 7)   // Mera Din ke yaad dilane ke liye
        if (Prefs.site(this).isEmpty()) askSite() else load(intent)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        if (req == 41) {
            picker?.onReceiveValue(if (res == RESULT_OK) WebChromeClient.FileChooserParams.parseResult(res, data) else null)
            picker = null
        } else super.onActivityResult(req, res, data)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (Prefs.site(this).isNotEmpty()) load(intent)
    }

    private fun load(i: Intent?) {
        val base = Prefs.site(this)
        // Kisi app se Share kiya hua text, ya overlay se "app mein kholo"
        val isPdf = i != null && i.action == Intent.ACTION_SEND && i.type == "application/pdf"
        if (isPdf) {
            @Suppress("DEPRECATION") val u = i!!.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
            Shared.uri = u
            Shared.name = u?.let { try { contentResolver.query(it, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null } } catch (e: Exception) { null } } ?: "shared.pdf"
        }
        val shared: String? = if (i != null && i.action == Intent.ACTION_SEND && !isPdf) i.getStringExtra(Intent.EXTRA_TEXT) else if (isPdf) null else i?.getStringExtra("text")
        i?.removeExtra("text")
        val go = i?.getStringExtra("go")
        val sec = i?.getStringExtra("sec") ?: "1"
        val say = i?.getStringExtra("say")
        i?.removeExtra("go"); i?.removeExtra("sec"); i?.removeExtra("say")
        if (!say.isNullOrBlank()) Prefs.setSay(this, say.take(300))
        val url = if (isPdf) "$base/index.html?tab=saathi&din=sir&pdf=1" else if (!shared.isNullOrBlank()) "$base/index.html?tab=saathi&text=" + Uri.encode(shared)
            else if (go == "din") "$base/index.html?tab=saathi&din=" + Uri.encode(sec) + (if (!say.isNullOrBlank()) "&say=1" else "") else "$base/index.html"
        web.loadUrl(url)
    }

    private fun askSite() {
        val box = EditText(this)
        box.hint = "https://aapki-site.vercel.app"
        box.inputType = InputType.TYPE_TEXT_VARIATION_URI
        AlertDialog.Builder(this)
            .setTitle("Mantrimandal site ka link")
            .setMessage("Wo https link jahan aapne Mantrimandal chalayi hai.")
            .setView(box)
            .setCancelable(false)
            .setPositiveButton("Aage") { _, _ ->
                val v = box.text.toString().trim()
                if (v.startsWith("https://") && Uri.parse(v).host != null) {
                    Prefs.setSite(this, v)
                    load(intent)
                } else {
                    Toast.makeText(this, "Link https:// se shuru hona chahiye", Toast.LENGTH_LONG).show()
                    askSite()
                }
            }
            .show()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    /**
     * Web page ko milne wala chhota darwaza. Sirf settings kholne aur sthiti batane ke kaam.
     * Message padhna ya bhejna yahan se nahi hota.
     */
    class Bridge(private val a: Activity) {
        @JavascriptInterface
        fun status(): String = JSONObject()
            .put("app", true)
            .put("a11y", WaService.isOn())
            .put("overlay", Settings.canDrawOverlays(a))
            .put("notif", NotifService.isOn(a))
            .put("bubble", Prefs.bubble(a))
            .toString()

        /** Share ki hui PDF, base64 mein (14 MB tak). Ek baar lene ke baad hat jaati hai. */
        @JavascriptInterface
        fun sharedPdf(): String {
            val u = Shared.uri ?: return ""
            return try {
                val b = a.contentResolver.openInputStream(u)?.use { it.readBytes() } ?: return ""
                if (b.size > 14 * 1024 * 1024) "" else android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP)
            } catch (e: Exception) { "" }
        }

        @JavascriptInterface
        fun sharedPdfName(): String = Shared.name.also { Shared.uri = null }

        /** Mera Din: yaad dilana. at = milliseconds (text mein), daily = roz dohrao. */
        @JavascriptInterface
        fun remind(id: String, at: String, title: String, body: String, daily: Boolean) {
            val t = at.toLongOrNull() ?: return
            Reminder.schedule(a.applicationContext, id.take(40), t, title, body, daily)
        }

        /** Data ki surakshit copy (sirf app ke private folder mein). Keys ya token isme nahi bheje jaate. */
        @JavascriptInterface
        fun mirrorSave(json: String) { try { java.io.File(a.filesDir, "mirror.json").writeText(json) } catch (e: Exception) { } }

        @JavascriptInterface
        fun mirrorLoad(): String = try { java.io.File(a.filesDir, "mirror.json").takeIf { it.exists() }?.readText() ?: "" } catch (e: Exception) { "" }

        /** Mera Din ka snapshot home screen widget ke liye. */
        @JavascriptInterface
        fun dinSnapshot(json: String) { Prefs.setDin(a.applicationContext, json.take(6000)); DinWidget.refresh(a.applicationContext) }

        /** Widget par dabaye "Hua" ticks (ek baar dene ke baad saaf). */
        /** Widget ke "Bolo" se aayi baat (ek baar deke saaf). */
        @JavascriptInterface
        fun say(): String { val t = Prefs.say(a.applicationContext); Prefs.setSay(a.applicationContext, ""); return t }

        @JavascriptInterface
        fun dinMarks(): String { val m = Prefs.dinm(a.applicationContext); Prefs.setDinm(a.applicationContext, ""); return if (m.isEmpty()) "[]" else m }

        @JavascriptInterface
        fun remindCancel(id: String) { Reminder.cancel(a.applicationContext, id.take(40)) }

        @JavascriptInterface
        fun openAccessibility() {
            a.runOnUiThread { a.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
        }

        @JavascriptInterface
        fun openNotifAccess() {
            a.runOnUiThread { a.startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")) }
        }

        @JavascriptInterface
        fun openOverlay() {
            a.runOnUiThread {
                a.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + a.packageName)))
            }
        }

        @JavascriptInterface
        fun openAppInfo() {
            a.runOnUiThread {
                a.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.packageName)))
            }
        }

        @JavascriptInterface
        fun rakshakGet(): String {
            val o = JSONObject().put("cfg", Rakshak.cfg(a)).put("stats", Rakshak.stats(a)).put("a11y", WaService.isOn())
                .put("overlay", Settings.canDrawOverlays(a))
            val apps = JSONObject()
            for ((k, v) in Rakshak.APPS) apps.put(k, v)
            return o.put("apps", apps).toString()
        }

        @JavascriptInterface
        fun rakshakSet(json: String): Boolean = try { Rakshak.set(a, json); true } catch (e: Exception) { false }

        @JavascriptInterface
        fun rakshakClear() { Rakshak.clear(a) }

        /**
         * Badhai card ke saath us number ki WhatsApp chat kholta hai. Card pehle se jura hota hai, par Send aap khud dabate ho.
         * (Android 10+ par tasveer Pictures/Mantrimandal mein rakhi jati hai.)
         */
        @JavascriptInterface
        fun shareCard(dataUrl: String, caption: String, num: String) {
            a.runOnUiThread {
                try {
                    val bytes = android.util.Base64.decode(dataUrl.substringAfter(","), android.util.Base64.DEFAULT)
                    val v = android.content.ContentValues()
                    v.put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, "badhai-" + System.currentTimeMillis() + ".jpg")
                    v.put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                    if (android.os.Build.VERSION.SDK_INT >= 29) v.put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Mantrimandal")
                    val uri = a.contentResolver.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v)
                    if (uri == null || android.os.Build.VERSION.SDK_INT < 29) {
                        // purane Android par tasveer nahi: sirf sandesh ke saath chat kholo
                        a.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + num + "?text=" + Uri.encode(caption))))
                        return@runOnUiThread
                    }
                    a.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    val i = Intent(Intent.ACTION_SEND)
                    i.type = "image/jpeg"
                    i.putExtra(Intent.EXTRA_STREAM, uri)
                    i.putExtra(Intent.EXTRA_TEXT, caption)
                    i.putExtra("jid", num + "@s.whatsapp.net")
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    i.setPackage("com.whatsapp")
                    try { a.startActivity(i) } catch (e: Exception) { i.setPackage(null); a.startActivity(Intent.createChooser(i, "Badhai bhejo")) }
                } catch (e: Exception) {
                    android.widget.Toast.makeText(a, "Card nahi khul paya", android.widget.Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun setBubble(on: Boolean) {
            Prefs.setBubble(a, on)
            if (!on) Overlay.hide()
        }
    }
}
