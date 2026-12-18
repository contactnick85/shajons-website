package com.shajons.app

import android.content.Context
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File
import java.time.LocalDate

private val STATUSES = listOf("new", "contacted", "shortlisted", "placed", "closed")
private fun statusLabel(s: String) = s.replaceFirstChar { it.uppercase() }

// ---------------------------------------------------------------------------------------------- Sign in
@Composable
fun OwnerGate(onExit: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var password by remember { mutableStateOf<String?>(null) }
    var checking by remember { mutableStateOf(Prefs.password(ctx).isNotBlank()) }
    var input by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }

    fun signIn(pw: String, saved: Boolean) {
        busy = true; err = null
        scope.launch {
            try {
                Api.admin(pw, "login")
                Prefs.setPassword(ctx, pw)
                Push.registerOwner(ctx, pw)
                password = pw
            } catch (e: Exception) {
                err = e.message
                if (saved && e.message?.contains("Incorrect") == true) Prefs.clear(ctx)
            } finally { busy = false; checking = false }
        }
    }
    LaunchedEffect(Unit) { val saved = Prefs.password(ctx); if (saved.isNotBlank()) signIn(saved, true) }

    BackHandler(onBack = onExit)
    if (password != null) {
        OwnerHome(password!!, onLogout = {
            Push.unregisterOwner(ctx, password!!); Prefs.clear(ctx); password = null; input = ""
        }, onExit = onExit)
        return
    }
    Column(Modifier.fillMaxSize()) {
        ScreenHeader("Owner login", "For the Shajons team only.", trailing = { TextButton(onExit) { Text("Close", color = Gold, fontWeight = FontWeight.Bold) } })
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (checking) { Box(Modifier.fillMaxWidth().padding(30.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Blue) }; return@Column }
            Text("Sign in with the dashboard password to read applications and manage job openings.", color = Muted)
            OutlinedTextField(input, { input = it }, Modifier.fillMaxWidth(), label = { Text("Password") }, singleLine = true,
                visualTransformation = PasswordVisualTransformation(), shape = androidx.compose.foundation.shape.RoundedCornerShape(12.dp))
            if (err != null) Banner(err!!, true)
            GoldButton(if (busy) "Signing in..." else "Sign in", Modifier.fillMaxWidth(), enabled = !busy && input.isNotBlank()) { signIn(input, true) }
        }
    }
}

// ---------------------------------------------------------------------------------------------- Home
@Composable
fun OwnerHome(pw: String, onLogout: () -> Unit, onExit: () -> Unit) {
    var tab by remember { mutableIntStateOf(0) }
    Column(Modifier.fillMaxSize()) {
        ScreenHeader("Owner dashboard", "Applications, inquiries and job openings.", trailing = {
            Column(horizontalAlignment = Alignment.End) {
                TextButton(onExit) { Text("Close", color = Gold, fontWeight = FontWeight.Bold) }
                TextButton(onLogout) { Text("Sign out", color = Color(0xFFC9D6F0)) }
            }
        })
        TabRow(tab, containerColor = Color.White, contentColor = Blue) {
            Tab(tab == 0, { tab = 0 }, text = { Text("Inbox", fontWeight = FontWeight.Bold) })
            Tab(tab == 1, { tab = 1 }, text = { Text("Job openings", fontWeight = FontWeight.Bold) })
        }
        if (tab == 0) OwnerInbox(pw) else OwnerJobs(pw)
    }
}

// ---------------------------------------------------------------------------------------------- Inbox
@Composable
fun OwnerInbox(pw: String) {
    val scope = rememberCoroutineScope()
    var records by remember { mutableStateOf<List<Record>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var filter by remember { mutableStateOf("all") }
    var openId by remember { mutableStateOf<String?>(null) }
    var reload by remember { mutableIntStateOf(0) }

    LaunchedEffect(reload) {
        error = null
        try {
            val j = Api.admin(pw, "inbox.list"); val a = j.optJSONArray("records")
            records = (0 until (a?.length() ?: 0)).map { Api.parseRecord(a!!.getJSONObject(it)) }
        } catch (e: Exception) { error = e.message; if (records == null) records = emptyList() }
    }
    val sel = records?.firstOrNull { it.id == openId }
    if (sel != null) {
        RecordDetail(pw, sel, onBack = { openId = null }, onChanged = { upd -> records = records!!.map { if (it.id == upd.id) upd else it } },
            onDeleted = { records = records!!.filter { it.id != sel.id }; openId = null })
        return
    }
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            (listOf("all") + STATUSES).forEach { s ->
                FilterChip(filter == s, { filter = s }, label = { Text(if (s == "all") "All" else statusLabel(s)) },
                    colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Navy, selectedLabelColor = Color.White))
            }
            AssistChip({ reload++ }, label = { Text("Refresh") })
        }
        if (error != null) Banner(error!!, true, Modifier.padding(12.dp))
        val shown = (records ?: emptyList()).filter { filter == "all" || it.status == filter }
        if (records == null) Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Blue) }
        else if (shown.isEmpty()) Text("Nothing here yet. New applications and inquiries from the website and the app appear here.", Modifier.padding(20.dp), color = Muted)
        else LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(shown, key = { it.id }) { r ->
                Card(Modifier.clickableNoRipple { openId = r.id }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(r.kind.uppercase(), color = Blue, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
                        Pill(statusLabel(r.status), if (r.status == "new") Color(0xFFE3F6EC) else Color(0xFFE6ECF7), if (r.status == "new") Color(0xFF0B5B36) else Blue)
                    }
                    Text(r.name.ifBlank { "(no name)" }, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                    val sub = listOf(r.role, r.company, r.phone).filter { it.isNotBlank() }.joinToString("  ·  ")
                    if (sub.isNotBlank()) Text(sub, color = Muted, fontSize = 13.sp)
                    Text(prettyTime(r.created), color = Muted, fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
fun RecordDetail(pw: String, r: Record, onBack: () -> Unit, onChanged: (Record) -> Unit, onDeleted: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var note by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    BackHandler(onBack = onBack)

    fun update(action: String, build: JSONObject.() -> Unit) = scope.launch {
        try { val j = Api.admin(pw, action, build); onChanged(Api.parseRecord(j.getJSONObject("record"))); err = null } catch (e: Exception) { err = e.message }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        TextButton(onBack) { Text("< Back to inbox", fontWeight = FontWeight.Bold) }
        Text(r.name.ifBlank { "(no name)" }, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
        Text("${r.kind}  ·  ${prettyTime(r.created)}", color = Muted, fontSize = 13.sp)
        if (err != null) Banner(err!!, true)
        Dropdown("Status", STATUSES.map { statusLabel(it) }, statusLabel(r.status), { s -> update("inbox.status") { put("id", r.id); put("status", s.lowercase()) } })
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (r.phone.isNotBlank()) { BlueButton("Call", Modifier.weight(1f)) { dial(ctx, r.phone) }; GoldButton("WhatsApp", Modifier.weight(1f)) { whatsapp(ctx, r.phone, "Hello ${r.name}, this is Shajons regarding your ${r.kind.lowercase()}.") } }
        }
        if (r.email.isNotBlank()) LineButton("Email ${r.email}", Modifier.fillMaxWidth()) { mail(ctx, r.email) }
        if (r.resumeName != null) LineButton("Open resume (${r.resumeName})", Modifier.fillMaxWidth()) {
            scope.launch { try { openResume(ctx, pw, r) } catch (e: Exception) { err = e.message } }
        }
        Card {
            r.fields.forEach { f ->
                Text(f.label, color = Muted, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(f.value, fontSize = 15.sp)
            }
        }
        Text("Notes", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
        if (r.notes.isEmpty()) Text("No notes yet.", color = Muted, fontSize = 14.sp)
        r.notes.forEach { n -> Text("${prettyTime(n.at)}: ${n.text}", fontSize = 14.sp) }
        FormField("Add a note, for example: called, interview Monday", note, { note = it }, minLines = 2)
        BlueButton("Add note", Modifier.fillMaxWidth(), enabled = note.isNotBlank()) { update("inbox.note") { put("id", r.id); put("text", note.trim()) }; note = "" }
        LineButton("Delete this entry", Modifier.fillMaxWidth(), danger = true) { confirmDelete = true }
        Spacer(Modifier.height(24.dp))
    }
    if (confirmDelete) AlertDialog(onDismissRequest = { confirmDelete = false },
        title = { Text("Delete this entry?") }, text = { Text("This removes it and its resume from the dashboard. It cannot be undone.") },
        confirmButton = { TextButton({ confirmDelete = false; scope.launch { try { Api.admin(pw, "inbox.delete") { put("id", r.id) }; onDeleted() } catch (e: Exception) { err = e.message } } }) { Text("Delete", color = Danger) } },
        dismissButton = { TextButton({ confirmDelete = false }) { Text("Cancel") } })
}

private suspend fun openResume(ctx: Context, pw: String, r: Record) {
    val bytes = Api.resume(pw, r.id)
    val name = (r.resumeName ?: "resume").replace(Regex("[^A-Za-z0-9._ -]"), "_")
    val dir = File(ctx.cacheDir, "resumes").apply { mkdirs() }
    val f = File(dir, name).apply { writeBytes(bytes) }
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
    val mime = when (name.substringAfterLast('.', "").lowercase()) {
        "pdf" -> "application/pdf"; "doc" -> "application/msword"
        "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        "jpg", "jpeg" -> "image/jpeg"; "png" -> "image/png"; else -> "*/*"
    }
    try {
        ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
        throw ApiException("No app on this phone can open that file. Install a PDF or Word viewer, or open the resume from the website dashboard.")
    }
}

// ---------------------------------------------------------------------------------------------- Job openings
@Composable
fun OwnerJobs(pw: String) {
    val scope = rememberCoroutineScope()
    var openings by remember { mutableStateOf<List<Opening>?>(null) }
    var categories by remember { mutableStateOf<List<String>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }
    var editing by remember { mutableStateOf<Opening?>(null) }
    var adding by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf<Opening?>(null) }

    fun apply(j: JSONObject) {
        openings = Api.parseOpenings(j.optJSONArray("openings"))
        j.optJSONArray("categories")?.let { a -> categories = (0 until a.length()).map { a.getString(it) } }
    }
    fun run(action: String, build: JSONObject.() -> Unit = {}) = scope.launch {
        try { apply(Api.admin(pw, action, build)); error = null } catch (e: Exception) { error = e.message }
    }
    LaunchedEffect(Unit) { run("openings.list") }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Changes here show on the website and in the app straight away.", color = Muted, fontSize = 13.sp)
        GoldButton("Add a job opening", Modifier.fillMaxWidth()) { adding = true }
        if (error != null) Banner(error!!, true)
        if (openings == null) Box(Modifier.fillMaxWidth().padding(30.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Blue) }
        else if (openings!!.isEmpty()) Text("No openings yet. Add the first one.", color = Muted)
        openings?.forEach { o ->
            Card {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(o.title, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, modifier = Modifier.weight(1f))
                    when (o.status) {
                        "live" -> Pill("Live", Color(0xFFE3F6EC), Color(0xFF0B5B36))
                        "hidden" -> Pill("Hidden", Color(0xFFFFF3CF), GoldDark)
                        else -> Pill("Expired", Color(0xFFEEEEEE), Color(0xFF555555))
                    }
                }
                Text(listOf(o.category, o.location).filter { it.isNotBlank() }.joinToString("  ·  ") + "  ·  closes ${prettyDate(o.closes)}", color = Muted, fontSize = 13.sp)
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    LineButton("Edit") { editing = o }
                    LineButton(if (o.hidden) "Show" else "Hide") { run(if (o.hidden) "openings.show" else "openings.hide") { put("id", o.id) } }
                    LineButton("+30 days") { run("openings.extend") { put("id", o.id); put("days", 30) } }
                    LineButton("Delete", danger = true) { deleting = o }
                }
            }
        }
        Spacer(Modifier.height(24.dp))
    }

    if (adding || editing != null) OpeningDialog(editing, categories, onDismiss = { adding = false; editing = null }) { op ->
        val e = editing; adding = false; editing = null
        val o = JSONObject().put("category", op.category).put("title", op.title).put("location", op.location).put("closes", op.closes).put("requirements", op.requirements)
        if (e == null) run("openings.add") { put("opening", o) } else run("openings.update") { put("id", e.id); put("opening", o) }
    }
    deleting?.let { d ->
        AlertDialog(onDismissRequest = { deleting = null }, title = { Text("Delete \"${d.title}\"?") }, text = { Text("It is removed from the website and the app. This cannot be undone. Use Hide if you may want it back.") },
            confirmButton = { TextButton({ deleting = null; run("openings.delete") { put("id", d.id) } }) { Text("Delete", color = Danger) } },
            dismissButton = { TextButton({ deleting = null }) { Text("Cancel") } })
    }
}

private data class OpeningInput(val category: String, val title: String, val location: String, val closes: String, val requirements: String)

@Composable
private fun OpeningDialog(existing: Opening?, categories: List<String>, onDismiss: () -> Unit, onSave: (OpeningInput) -> Unit) {
    var cat by remember { mutableStateOf(existing?.category ?: categories.firstOrNull().orEmpty()) }
    var newCat by remember { mutableStateOf("") }
    var title by remember { mutableStateOf(existing?.title ?: "") }
    var loc by remember { mutableStateOf(existing?.location ?: "") }
    var closes by remember { mutableStateOf(existing?.closes ?: LocalDate.now().plusDays(30).toString()) }
    var req by remember { mutableStateOf(existing?.requirements ?: "") }
    var err by remember { mutableStateOf<String?>(null) }
    val newLabel = "+ Add a new category..."
    val options = (categories + listOfNotNull(existing?.category)).distinct() + newLabel
    AlertDialog(onDismissRequest = onDismiss,
        title = { Text(if (existing == null) "Add a job opening" else "Edit opening") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Dropdown("Category", options, if (cat.isBlank()) newLabel else cat, { cat = if (it == newLabel) "" else it })
                if (cat.isBlank()) FormField("New category name", newCat, { newCat = it })
                FormField("Job title *", title, { title = it })
                FormField("Location", loc, { loc = it })
                FormField("Closing date (YYYY-MM-DD)", closes, { closes = it })
                FormField("Requirements (optional)", req, { req = it }, minLines = 3)
                if (err != null) Text(err!!, color = Danger, fontSize = 13.sp)
            }
        },
        confirmButton = {
            TextButton({
                val c = if (cat.isBlank()) newCat.trim() else cat
                when {
                    c.isBlank() -> err = "Please choose or enter a category."
                    title.isBlank() -> err = "Please enter a job title."
                    !Regex("\\d{4}-\\d{2}-\\d{2}").matches(closes.trim()) -> err = "Use the date format YYYY-MM-DD."
                    else -> onSave(OpeningInput(c, title.trim(), loc.trim(), closes.trim(), req.trim()))
                }
            }) { Text(if (existing == null) "Add" else "Save", fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}
