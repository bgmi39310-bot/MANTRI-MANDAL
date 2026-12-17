package com.mantrimandal.saathi

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var web: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)
        Web.configure(web)
        web.addJavascriptInterface(Bridge(this), "Android")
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
        web.webChromeClient = WebChromeClient()
        if (Prefs.site(this).isEmpty()) askSite() else load(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (Prefs.site(this).isNotEmpty()) load(intent)
    }

    private fun load(i: Intent?) {
        val base = Prefs.site(this)
        // Kisi app se Share kiya hua text, ya overlay se "app mein kholo"
        val shared: String? = if (i != null && i.action == Intent.ACTION_SEND) i.getStringExtra(Intent.EXTRA_TEXT) else i?.getStringExtra("text")
        i?.removeExtra("text")
        val url = if (!shared.isNullOrBlank()) "$base/index.html?tab=saathi&text=" + Uri.encode(shared) else "$base/index.html"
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
            .put("bubble", Prefs.bubble(a))
            .toString()

        @JavascriptInterface
        fun openAccessibility() {
            a.runOnUiThread { a.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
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

        @JavascriptInterface
        fun setBubble(on: Boolean) {
            Prefs.setBubble(a, on)
            if (!on) Overlay.hide()
        }
    }
}
