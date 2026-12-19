package com.mantrimandal.saathi

import android.content.Context

object Prefs {
    private fun p(c: Context) = c.getSharedPreferences("mm", Context.MODE_PRIVATE)

    fun site(c: Context): String = p(c).getString("site", "") ?: ""
    fun setSite(c: Context, v: String) {
        p(c).edit().putString("site", v.trim().trimEnd('/')).apply()
    }

    fun bubble(c: Context): Boolean = p(c).getBoolean("bubble", true)
    fun setBubble(c: Context, on: Boolean) {
        p(c).edit().putBoolean("bubble", on).apply()
    }

    // Mera Rakshak: setting aur ginti. Sirf is phone par, cloud mein kabhi nahi.
    fun rk(c: Context): String = p(c).getString("rk", "") ?: ""
    fun setRk(c: Context, v: String) { p(c).edit().putString("rk", v).apply() }
    fun rks(c: Context): String = p(c).getString("rks", "") ?: ""
    fun setRks(c: Context, v: String) { p(c).edit().putString("rks", v).apply() }

    // Mera Din ke reminder (sirf is phone par)
    fun rem(c: Context): String = p(c).getString("rem", "") ?: ""
    fun setRem(c: Context, v: String) { p(c).edit().putString("rem", v).apply() }

    // Mera Din home-screen window: snapshot aur widget se lage "Hua" tick (sirf is phone par)
    fun din(c: Context): String = p(c).getString("din", "") ?: ""
    fun setDin(c: Context, v: String) { p(c).edit().putString("din", v).apply() }
    fun dinm(c: Context): String = p(c).getString("dinm", "") ?: ""
    fun setDinm(c: Context, v: String) { p(c).edit().putString("dinm", v).apply() }

    // Widget ke "Bolo" se aayi baat (URL mein nahi bhejte, taaki server tak na jaye)
    fun say(c: Context): String = p(c).getString("say", "") ?: ""
    fun setSay(c: Context, v: String) { p(c).edit().putString("say", v).apply() }

    // Reel notes: Instagram mein bubble dikhana (chalu/band)
    fun notes(c: Context): Boolean = p(c).getBoolean("notes", true)
    fun setNotes(c: Context, on: Boolean) { p(c).edit().putBoolean("notes", on).apply() }
}
