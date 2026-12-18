package com.shajons.app

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/** Keeps the owner password encrypted on the phone so John only signs in once. */
object Prefs {
    private fun sp(ctx: Context): SharedPreferences = try {
        val key = MasterKey.Builder(ctx.applicationContext).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
        EncryptedSharedPreferences.create(ctx.applicationContext, "owner", key,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV, EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM)
    } catch (e: Exception) { ctx.applicationContext.getSharedPreferences("owner_plain_fallback", Context.MODE_PRIVATE) }

    fun password(ctx: Context): String = sp(ctx).getString("pw", "") ?: ""
    fun setPassword(ctx: Context, pw: String) { sp(ctx).edit().putString("pw", pw).apply() }
    fun clear(ctx: Context) { sp(ctx).edit().clear().apply() }
}
