package com.shajons.app

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.FormBody
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class ApiException(message: String) : Exception(message)

data class Opening(
    val id: String, val category: String, val title: String, val location: String,
    val requirements: String, val closes: String, val status: String = "live", val hidden: Boolean = false,
) {
    /** Value stored in the application form, identical to the website. */
    val formValue get() = "$title ($category)"
}

data class Picked(val name: String, val mime: String, val bytes: ByteArray)

data class Note(val at: String, val text: String)
data class Field(val label: String, val value: String)
data class Record(
    val id: String, val form: String, val kind: String, val status: String, val created: String,
    val name: String, val email: String, val phone: String, val role: String, val company: String,
    val fields: List<Field>, val notes: List<Note>, val resumeName: String?,
)

object Api {
    const val BASE = "https://shajons.com"
    const val MAX_UPLOAD = 8 * 1024 * 1024

    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS).readTimeout(60, TimeUnit.SECONDS).writeTimeout(60, TimeUnit.SECONDS).build()

    private fun fail(e: Exception): Nothing =
        if (e is ApiException || e is kotlinx.coroutines.CancellationException) throw e else throw ApiException("No internet connection or the server is not reachable. Please try again.")

    // ------------------------------------------------------------------ public
    suspend fun openings(): List<Opening> = withContext(Dispatchers.IO) {
        try {
            client.newCall(Request.Builder().url("$BASE/.netlify/functions/openings").header("Cache-Control", "no-store").build()).execute().use { r ->
                if (!r.isSuccessful) throw ApiException("Could not load the openings.")
                val j = JSONObject(r.body?.string() ?: "{}")
                if (j.optString("error") == "unavailable") throw ApiException("Openings are temporarily unavailable.")
                parseOpenings(j.optJSONArray("openings"))
            }
        } catch (e: Exception) { fail(e) }
    }

    /** Sends a form to the same place the website forms go, so it reaches John's inbox and email. */
    suspend fun submit(form: String, fields: Map<String, String>, file: Picked? = null, fileField: String = "resume") = withContext(Dispatchers.IO) {
        try {
            val body = if (file != null) {
                val mb = MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("form-name", form).addFormDataPart("bot-field", "")
                fields.forEach { (k, v) -> mb.addFormDataPart(k, v) }
                mb.addFormDataPart(fileField, file.name, file.bytes.toRequestBody((file.mime.ifBlank { "application/octet-stream" }).toMediaTypeOrNull()))
                mb.build()
            } else {
                val fb = FormBody.Builder().add("form-name", form).add("bot-field", "")
                fields.forEach { (k, v) -> fb.add(k, v) }
                fb.build()
            }
            client.newCall(Request.Builder().url("$BASE/").post(body).build()).execute().use { r ->
                if (!r.isSuccessful) throw ApiException("The form could not be sent (error ${r.code}). Please try again or call us.")
            }
        } catch (e: Exception) { fail(e) }
    }

    fun readPicked(ctx: Context, uri: Uri): Picked {
        val cr = ctx.contentResolver
        var name = "resume"
        cr.query(uri, null, null, null, null)?.use { c ->
            val i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (i >= 0 && c.moveToFirst()) name = c.getString(i) ?: name
        }
        val bytes = cr.openInputStream(uri)?.use { it.readBytes() } ?: throw ApiException("That file could not be read.")
        if (bytes.size > MAX_UPLOAD) throw ApiException("That file is over 8 MB. Please choose a smaller one.")
        return Picked(name, cr.getType(uri) ?: "application/octet-stream", bytes)
    }

    // ------------------------------------------------------------------ owner
    suspend fun admin(password: String, action: String, build: JSONObject.() -> Unit = {}): JSONObject = withContext(Dispatchers.IO) {
        try {
            val j = JSONObject().put("password", password).put("action", action).apply(build)
            val req = Request.Builder().url("$BASE/.netlify/functions/manage-api").post(j.toString().toRequestBody("application/json".toMediaTypeOrNull())).build()
            client.newCall(req).execute().use { r ->
                val text = r.body?.string() ?: "{}"
                val out = try { JSONObject(text) } catch (e: Exception) { JSONObject() }
                if (!r.isSuccessful) throw ApiException(out.optString("error").ifBlank { "Something went wrong (error ${r.code})." })
                out
            }
        } catch (e: Exception) { fail(e) }
    }

    suspend fun resume(password: String, id: String): ByteArray = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().put("password", password).put("id", id).toString().toRequestBody("application/json".toMediaTypeOrNull())
            client.newCall(Request.Builder().url("$BASE/.netlify/functions/manage-file").post(body).build()).execute().use { r ->
                if (!r.isSuccessful) throw ApiException("The resume file could not be found.")
                r.body?.bytes() ?: throw ApiException("The resume file could not be found.")
            }
        } catch (e: Exception) { fail(e) }
    }

    fun parseOpenings(a: JSONArray?): List<Opening> = (0 until (a?.length() ?: 0)).map { i ->
        val o = a!!.getJSONObject(i)
        Opening(o.optString("id"), o.optString("category"), o.optString("title"), o.optString("location"),
            o.optString("requirements"), o.optString("closes"), o.optString("status", "live"), o.optBoolean("hidden", false))
    }

    fun parseRecord(o: JSONObject): Record {
        val f = o.optJSONArray("fields"); val n = o.optJSONArray("notes")
        return Record(
            o.optString("id"), o.optString("form"), o.optString("kind"), o.optString("status", "new"), o.optString("created"),
            o.optString("name"), o.optString("email"), o.optString("phone"), o.optString("role"), o.optString("company"),
            (0 until (f?.length() ?: 0)).map { Field(f!!.getJSONObject(it).optString("label"), f.getJSONObject(it).optString("value")) },
            (0 until (n?.length() ?: 0)).map { Note(n!!.getJSONObject(it).optString("at"), n.getJSONObject(it).optString("text")) },
            o.optJSONObject("resume")?.optString("filename"),
        )
    }
}
