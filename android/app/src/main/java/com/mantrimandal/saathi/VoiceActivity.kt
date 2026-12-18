package com.mantrimandal.saathi

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.Toast

/**
 * Widget ka "🎤 Bolo": phone ki apni awaaz-pehchan khulti hai, aap bolte ho ("kal subah 7 baje maths yaad dilana" ya "SSC exam 12 March"),
 * phir baat Mera Din ko mil jati hai. Awaaz phone ki apni service (Google) pehchanti hai; Mantrimandal koi awaaz record nahi karta.
 */
class VoiceActivity : Activity() {
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Bolo: kal subah 7 baje maths yaad dilana, ya SSC exam 12 March")
        try { startActivityForResult(i, 1) } catch (e: Exception) {
            Toast.makeText(this, "Is phone mein awaaz-pehchan nahi mili. Likhkar batao.", Toast.LENGTH_LONG).show()
            startActivity(Intent(this, MainActivity::class.java).putExtra("go", "din").putExtra("sec", "rem").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            finish()
        }
    }

    override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        super.onActivityResult(req, res, data)
        val t = if (res == RESULT_OK) data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() else null
        if (!t.isNullOrBlank()) startActivity(Intent(this, MainActivity::class.java).putExtra("go", "din").putExtra("sec", "rem").putExtra("say", t).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        finish()
    }
}
