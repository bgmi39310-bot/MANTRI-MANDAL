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
}
