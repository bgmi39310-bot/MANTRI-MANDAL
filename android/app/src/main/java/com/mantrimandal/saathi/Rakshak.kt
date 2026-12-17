package com.mantrimandal.saathi

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.Context
import android.graphics.Color
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.ArrayDeque
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * Mera Rakshak: aap khud chuno ki kaun se apps par nazar rakhni hai. Screen ka text (caption, hashtag, URL) padhta hai,
 * koi screenshot ya video nahi. Text kabhi save nahi hota, sirf ginti (kitni baar roka, kis app mein, kis ghante).
 * Sab kuch sirf is phone mein rehta hai. Finance apps (PhonePe, bank...) kabhi nahi padhe jate.
 *
 * Star: 1 sirf batao, 2 khud skip/peeche, 3 skip + lagataar 5 baar ho to 10 minute ka break.
 */
object Rakshak {
    val APPS = linkedMapOf(
        "com.instagram.android" to "Instagram", "com.google.android.youtube" to "YouTube", "com.android.chrome" to "Chrome",
        "org.telegram.messenger" to "Telegram", "com.facebook.katana" to "Facebook", "com.snapchat.android" to "Snapchat",
        "com.sec.android.app.sbrowser" to "Samsung Internet", "org.mozilla.firefox" to "Firefox"
    )
    private val REELS = setOf("com.instagram.android", "com.google.android.youtube", "com.facebook.katana", "com.snapchat.android")
    // In naam wale apps ko kabhi nahi padhna, chahe galti se list mein aa jayein
    private val NEVER = listOf("phonepe", "paytm", "paisa", "bank", "upi", "sbi", "hdfc", "icici", "axis", "bhim", "gpay", "wallet", "cred", "password", "authenticator")
    // Chhoti, saaf list. Aap Settings mein apne shabd bhi jod sakte ho, aur "galat roka" dabane par shabd hat jata hai.
    private val WORDS = listOf(
        "porn", "porno", "pornhub", "xvideos", "xnxx", "xxx", "nsfw", "onlyfans", "nude", "nudes", "sex video", "sexy video",
        "adult video", "hot video", "18+", "desi sex", "sex story", "sexy", "bf video", "blue film",
        "सेक्स", "पॉर्न", "नंगी", "अश्लील"
    )
    private val main = Handler(Looper.getMainLooper())
    private val hits = ArrayDeque<Long>()
    private val pendingSec = HashMap<String, Long>()
    private val lastSeen = HashMap<String, Long>()
    @Volatile private var lockUntil = 0L
    private var lastScan = 0L
    private var lastHit = 0L
    private var lastFlush = 0L
    private var notice: LinearLayout? = null
    private var lastTerm = ""

    private fun never(pkg: String) = NEVER.any { pkg.contains(it, ignoreCase = true) }

    // ---------- setting
    fun cfg(c: Context): JSONObject {
        val o = try { JSONObject(Prefs.rk(c)) } catch (e: Exception) { JSONObject() }
        if (!o.has("on")) o.put("on", false)
        if (!o.has("level")) o.put("level", 2)
        if (!o.has("apps")) o.put("apps", JSONArray(listOf("com.instagram.android", "com.google.android.youtube", "com.android.chrome")))
        if (!o.has("reason")) o.put("reason", "")
        if (!o.has("words")) o.put("words", JSONArray())
        if (!o.has("allow")) o.put("allow", JSONArray())
        return o
    }

    fun set(c: Context, json: String) {
        val inn = JSONObject(json)
        val o = cfg(c)
        for (k in listOf("on", "level", "apps", "reason", "words")) if (inn.has(k)) o.put(k, inn.get(k))
        // sirf pehchane hue apps, aur finance wale kabhi nahi
        val apps = JSONArray()
        val a = o.getJSONArray("apps")
        for (i in 0 until a.length()) { val p = a.getString(i); if (p in APPS && !never(p)) apps.put(p) }
        o.put("apps", apps)
        Prefs.setRk(c, o.toString())
    }

    fun clear(c: Context) { Prefs.setRks(c, ""); synchronized(hits) { hits.clear() }; lockUntil = 0L }

    fun stats(c: Context): JSONObject = try { JSONObject(Prefs.rks(c)) } catch (e: Exception) { JSONObject() }

    // ---------- ginti (sirf sankhya)
    private fun day() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun bump(c: Context, key: String, app: String? = null, hour: Boolean = false, by: Long = 1) {
        val s = stats(c); val d = day()
        val o = s.optJSONObject(d) ?: JSONObject()
        o.put(key, o.optLong(key) + by)
        if (app != null) { val m = o.optJSONObject(key + "_app") ?: JSONObject(); m.put(app, m.optLong(app) + by); o.put(key + "_app", m) }
        if (hour) { val h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY).toString(); val m = o.optJSONObject("hours") ?: JSONObject(); m.put(h, m.optLong(h) + 1); o.put("hours", m) }
        s.put(d, o)
        // 30 din se purani ginti hata do
        val keys = s.keys().asSequence().toList().sorted()
        for (k in keys.dropLast(30)) s.remove(k)
        Prefs.setRks(c, s.toString())
    }

    private fun flushSeconds(c: Context) {
        if (pendingSec.isEmpty()) return
        val copy = HashMap(pendingSec); pendingSec.clear()
        for ((app, sec) in copy) bump(c, "sec", app, false, sec)
        lastFlush = System.currentTimeMillis()
    }

    // ---------- nazar
    fun onEvent(svc: AccessibilityService, pkg: String, root: AccessibilityNodeInfo) {
        val c = svc.applicationContext
        if (never(pkg)) return
        val cf = cfg(c)
        if (!cf.optBoolean("on")) return
        val apps = cf.getJSONArray("apps")
        var watched = false
        for (i in 0 until apps.length()) if (apps.getString(i) == pkg) watched = true
        if (!watched) return
        val now = System.currentTimeMillis()
        val last = lastSeen[pkg] ?: 0L
        lastSeen[pkg] = now
        if (now - last in 1..5000) pendingSec[pkg] = (pendingSec[pkg] ?: 0L) + (now - last) / 1000
        if (now - lastFlush > 60_000) flushSeconds(c)

        if (now < lockUntil) {                       // level 3 ka break
            svc.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)
            show(c, "⏸️ Break chal raha hai. " + ((lockUntil - now) / 60000 + 1) + " minute baad dobara.", false)
            return
        }
        if (now - lastScan < 800) return
        lastScan = now
        val term = match(collect(root), cf) ?: return
        if (now - lastHit < 3000) return
        lastHit = now
        lastTerm = term
        act(svc, c, pkg, term, cf)
    }

    private fun collect(root: AccessibilityNodeInfo): String {
        val sb = StringBuilder()
        val q = ArrayDeque<AccessibilityNodeInfo>()
        q.add(root)
        var seen = 0
        while (q.isNotEmpty() && seen < 220 && sb.length < 2500) {
            val n = q.poll() ?: break
            seen++
            if (n.isPassword) continue
            n.text?.let { sb.append(it.toString().take(200)).append(' ') }
            n.contentDescription?.let { sb.append(it.toString().take(200)).append(' ') }
            for (i in 0 until n.childCount) n.getChild(i)?.let { q.add(it) }
        }
        return sb.toString().lowercase()
    }

    private fun match(text: String, cf: JSONObject): String? {
        if (text.isBlank()) return null
        val allow = HashSet<String>()
        cf.getJSONArray("allow").let { for (i in 0 until it.length()) allow.add(it.getString(i).lowercase()) }
        val list = ArrayList(WORDS)
        cf.getJSONArray("words").let { for (i in 0 until it.length()) list.add(it.getString(i).lowercase().trim()) }
        for (w in list) {
            if (w.length < 2 || w in allow) continue
            val ok = if (w.all { it.isLetterOrDigit() } && w.all { it.code < 128 }) Regex("(^|[^a-z0-9])" + Regex.escape(w) + "([^a-z0-9]|$)").containsMatchIn(text) else text.contains(w)
            if (ok) return w
        }
        return null
    }

    // ---------- karwai
    private fun act(svc: AccessibilityService, c: Context, pkg: String, term: String, cf: JSONObject) {
        val level = cf.optInt("level", 2)
        bump(c, "hit", pkg, true)
        var line = "🛡️ Rukna! "
        val reason = cf.optString("reason")
        if (reason.isNotBlank()) line += "\"" + reason.take(160) + "\" "
        if (level >= 2) {
            line += "(skip kar diya) "
            if (pkg in REELS) swipeUp(svc) else svc.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK)
            bump(c, "skip", pkg)
        }
        if (level >= 3) {
            val now = System.currentTimeMillis()
            synchronized(hits) {
                hits.add(now)
                while (hits.isNotEmpty() && now - hits.first > 10 * 60_000) hits.poll()
                if (hits.size >= 5) {
                    lockUntil = now + 10 * 60_000
                    hits.clear()
                    svc.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)
                    line = "⏸️ Lagataar 5 baar. 10 minute ka break. Paani piyo ya tehal lo. " + (if (reason.isNotBlank()) "\"" + reason.take(120) + "\"" else "")
                }
            }
        }
        flushSeconds(c)
        show(c, line, true)
    }

    private fun swipeUp(svc: AccessibilityService) {
        val dm = svc.resources.displayMetrics
        val path = Path()
        path.moveTo(dm.widthPixels * 0.5f, dm.heightPixels * 0.75f)
        path.lineTo(dm.widthPixels * 0.5f, dm.heightPixels * 0.25f)
        val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(path, 0, 180)).build()
        svc.dispatchGesture(g, null, null)
    }

    private fun dp(c: Context, v: Int) = (v * c.resources.displayMetrics.density).toInt()

    /** Upar ek chhota card: sandesh, aur do button (sahi roka / galat roka). Overlay ijazat na ho to Toast. */
    private fun show(c: Context, msg: String, withButtons: Boolean) {
        main.post {
            if (!Settings.canDrawOverlays(c)) { Toast.makeText(c, msg, Toast.LENGTH_LONG).show(); return@post }
            val wm = c.getSystemService(Context.WINDOW_SERVICE) as WindowManager
            notice?.let { try { wm.removeView(it) } catch (e: Exception) { } }
            val box = LinearLayout(c)
            box.orientation = LinearLayout.VERTICAL
            val bg = GradientDrawable(); bg.setColor(0xF2201B4F.toInt()); bg.cornerRadius = dp(c, 14).toFloat()
            box.background = bg
            box.setPadding(dp(c, 14), dp(c, 10), dp(c, 14), dp(c, 10))
            val t = TextView(c); t.text = msg; t.setTextColor(Color.WHITE); t.textSize = 14f
            box.addView(t)
            val close = { try { wm.removeView(box) } catch (e: Exception) { }; if (notice === box) notice = null }
            if (withButtons) {
                val row = LinearLayout(c); row.orientation = LinearLayout.HORIZONTAL
                val ok = Button(c); ok.text = "👍 Sahi roka"; ok.setOnClickListener { bump(c, "ok"); close() }
                val bad = Button(c); bad.text = "👎 Galat roka"; bad.setOnClickListener { feedbackBad(c); close() }
                row.addView(ok, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                row.addView(bad, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                box.addView(row)
            }
            val lp = WindowManager.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT
            )
            lp.gravity = Gravity.TOP
            lp.y = dp(c, 24)
            lp.horizontalMargin = 0.03f
            try { wm.addView(box, lp); notice = box; main.postDelayed({ close() }, 9000) } catch (e: Exception) { }
        }
    }

    /** "Galat roka": wo shabd aage se nahi pakdega, aur ginti mein dikhega. */
    private fun feedbackBad(c: Context) {
        bump(c, "bad")
        if (lastTerm.isBlank()) return
        val o = cfg(c)
        o.getJSONArray("allow").put(lastTerm)
        Prefs.setRk(c, o.toString())
    }
}
