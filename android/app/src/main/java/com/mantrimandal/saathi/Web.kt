package com.mantrimandal.saathi

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.webkit.WebSettings
import android.webkit.WebView

object Web {
    @SuppressLint("SetJavaScriptEnabled")
    fun configure(w: WebView) {
        val s = w.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.mediaPlaybackRequiresUserGesture = true
    }

    // Sirf aapki apni site (jo pehli baar daali thi) app ke andar khulti hai
    fun sameSite(c: Context, u: Uri): Boolean {
        val host = Uri.parse(Prefs.site(c)).host
        return host != null && u.host == host
    }
}
