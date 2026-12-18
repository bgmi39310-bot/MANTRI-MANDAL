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
}
