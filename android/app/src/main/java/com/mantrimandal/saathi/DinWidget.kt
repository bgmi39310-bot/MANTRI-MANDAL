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

        private fun act(c: Context, code: Int, sec: String) = PendingIntent.getActivity(c, code, Intent(c, MainActivity::class.java).putExtra("go", "din").putExtra("sec", sec).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        fun build(c: Context): RemoteViews {
            val v = RemoteViews(c.packageName, R.layout.widget_din)
            val s = snap(c)
            val now = System.currentTimeMillis()
            val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            val open = act(c, 99, "1")
            for (id in intArrayOf(R.id.w_root, R.id.w_title, R.id.w_sub, R.id.w_foot)) v.setOnClickPendingIntent(id, open)
            v.setOnClickPendingIntent(R.id.w_voice, PendingIntent.getActivity(c, 98, Intent(c, VoiceActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            v.setOnClickPendingIntent(R.id.w_rem, act(c, 97, "rem"))
            v.setOnClickPendingIntent(R.id.w_exam, act(c, 96, "exam"))
            v.setOnClickPendingIntent(R.id.w_test, act(c, 95, "test"))   // 📝 Test: app khulkar seedha test banata hai

            // Exam: sabse paas wala upar, doosra neeche line mein. Exam nahi daala to batao kaise.
            val exams = s.optJSONArray("exams")
            val e0 = exams?.optJSONObject(0)
            val others = (1 until (exams?.length() ?: 0)).joinToString(" · ") { val e = exams!!.getJSONObject(it); e.optString("n") + ": " + e.optInt("d") + " din" }
            // (Test button upar bandha hai; neeche title)
            v.setTextViewText(R.id.w_title, if (e0 != null) "🗓️ " + e0.optString("n") + ": " + (if (e0.optInt("d") == 0) "aaj!" else e0.optInt("d").toString() + " din bache") else "📅 Exam kab hai? Neeche \"Exam\" ya \"Bolo\" dabao")

            val tasks = s.optJSONArray("tasks")
            val planOk = s.optString("date") == today && tasks != null && tasks.length() > 0
            if (planOk) v.setTextViewText(R.id.w_sub, "Aaj " + s.optInt("done") + "/" + s.optInt("total") + " task hue" + (if (others.isNotEmpty()) "  ·  $others" else ""))
            else v.setTextViewText(R.id.w_sub, if (e0 == null) "Exam, subject aur ghante batao, phir roz ka plan yahin dikhega" else "Aaj ka plan taiyar karne ke liye tap karo")
            for (i in ROWS.indices) {
                val t = if (planOk) tasks!!.optJSONObject(i) else null
                if (t == null) { v.setViewVisibility(ROWS[i], View.GONE); continue }
                val done = t.optString("st") == "haan"
                v.setViewVisibility(ROWS[i], View.VISIBLE)
                v.setTextViewText(TXT[i], (if (done) "✔ " else "") + t.optString("s") + ": " + t.optString("t"))
                v.setViewVisibility(BTN[i], if (done) View.INVISIBLE else View.VISIBLE)
                v.setOnClickPendingIntent(BTN[i], PendingIntent.getBroadcast(c, 100 + i, Intent(c, DinWidget::class.java).setAction(ACT).putExtra("i", i), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            }
            // Aane wale yaad dilane (agle 3)
            val rems = s.optJSONArray("rem"); val fmt = SimpleDateFormat("d MMM, h:mm a", Locale.getDefault())
            val up = (0 until (rems?.length() ?: 0)).map { rems!!.getJSONObject(it) }.filter { it.optBoolean("d") || it.optLong("at") > now }.take(3)
            v.setViewVisibility(R.id.w_mh, if (up.isEmpty()) View.GONE else View.VISIBLE)
            val MR = intArrayOf(R.id.w_m0, R.id.w_m1, R.id.w_m2)
            for (i in MR.indices) {
                val r = up.getOrNull(i)
                if (r == null) { v.setViewVisibility(MR[i], View.GONE); continue }
                v.setViewVisibility(MR[i], View.VISIBLE)
                v.setTextViewText(MR[i], (if (r.optBoolean("d")) "🔁 " else "• ") + fmt.format(Date(r.optLong("at"))) + "  " + r.optString("t"))
            }
            return v
        }
    }
}
