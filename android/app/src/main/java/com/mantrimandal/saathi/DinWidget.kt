package com.mantrimandal.saathi

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Home screen ki chhoti window "Mera Din": aaj ke task, kitne hue, exam mein kitne din, aur har task ke saamne "Hua" button.
 * App (web) ek chhota snapshot yahin rakhta hai; "Hua" dabane par yahin tick lagta hai aur app khulne par wahan bhi lag jata hai.
 * Sirf is phone par. Koi network nahi.
 */
class DinWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { for (id in ids) m.updateAppWidget(id, build(c)) }

    override fun onReceive(c: Context, i: Intent) {
        super.onReceive(c, i)
        if (i.action == ACT) { mark(c, i.getIntExtra("i", -1)); refresh(c) }
    }

    companion object {
        const val ACT = "com.mantrimandal.saathi.DIN_MARK"
        private val ROWS = intArrayOf(R.id.w_r0, R.id.w_r1, R.id.w_r2, R.id.w_r3, R.id.w_r4)
        private val TXT = intArrayOf(R.id.w_t0, R.id.w_t1, R.id.w_t2, R.id.w_t3, R.id.w_t4)
        private val BTN = intArrayOf(R.id.w_b0, R.id.w_b1, R.id.w_b2, R.id.w_b3, R.id.w_b4)

        fun refresh(c: Context) {
            val m = AppWidgetManager.getInstance(c)
            for (id in m.getAppWidgetIds(ComponentName(c, DinWidget::class.java))) m.updateAppWidget(id, build(c))
        }

        private fun snap(c: Context): JSONObject = try { JSONObject(Prefs.din(c)) } catch (e: Exception) { JSONObject() }

        /** Widget par "Hua" dabaya: snapshot mein tick lagao aur app ke liye yaad rakho (app khulne par wahan bhi lagega). */
        fun mark(c: Context, idx: Int) {
            val s = snap(c); val t = s.optJSONArray("tasks")?.optJSONObject(idx) ?: return
            if (t.optString("st") == "haan") return
            t.put("st", "haan"); s.put("done", s.optInt("done") + 1); Prefs.setDin(c, s.toString())
            val marks = try { JSONArray(Prefs.dinm(c)) } catch (e: Exception) { JSONArray() }
            marks.put(JSONObject().put("id", t.optString("id")).put("date", s.optString("date")))
            Prefs.setDinm(c, marks.toString())
        }

        fun build(c: Context): RemoteViews {
            val v = RemoteViews(c.packageName, R.layout.widget_din)
            val s = snap(c)
            val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            val open = PendingIntent.getActivity(c, 99, Intent(c, MainActivity::class.java).putExtra("go", "din").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            for (id in intArrayOf(R.id.w_root, R.id.w_title, R.id.w_sub, R.id.w_foot)) v.setOnClickPendingIntent(id, open)
            val tasks = s.optJSONArray("tasks")
            if (s.optString("date") != today || tasks == null || tasks.length() == 0) {
                // Aaj ka plan abhi bana nahi (plan app ke andar banta hai)
                v.setTextViewText(R.id.w_title, "🗓️ Mera Din")
                v.setTextViewText(R.id.w_sub, "Aaj ka plan taiyar karne ke liye tap karo")
                for (r in ROWS) v.setViewVisibility(r, View.GONE)
                return v
            }
            val days = s.optInt("days", -1)
            v.setTextViewText(R.id.w_title, "🗓️ " + (if (days >= 0 && s.optString("exam").isNotEmpty()) s.optString("exam") + ": " + (if (days == 0) "aaj!" else "$days din") else "Mera Din"))
            v.setTextViewText(R.id.w_sub, "Aaj " + s.optInt("done") + "/" + s.optInt("total") + " hue")
            for (i in ROWS.indices) {
                val t = tasks.optJSONObject(i)
                if (t == null) { v.setViewVisibility(ROWS[i], View.GONE); continue }
                val done = t.optString("st") == "haan"
                v.setViewVisibility(ROWS[i], View.VISIBLE)
                v.setTextViewText(TXT[i], (if (done) "✔ " else "") + t.optString("s") + ": " + t.optString("t"))
                v.setViewVisibility(BTN[i], if (done) View.INVISIBLE else View.VISIBLE)
                v.setOnClickPendingIntent(BTN[i], PendingIntent.getBroadcast(c, 100 + i, Intent(c, DinWidget::class.java).setAction(ACT).putExtra("i", i), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            }
            return v
        }
    }
}
