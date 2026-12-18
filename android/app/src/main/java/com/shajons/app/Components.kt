package com.shajons.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

const val PHONE_1 = "+971558194662"
const val PHONE_2 = "+971583092199"
const val EMAIL = "john@shajons.com"
const val WHATSAPP = "971558194662"

fun toast(ctx: Context, msg: String) = Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()

fun openLink(ctx: Context, url: String) = try {
    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
} catch (e: Exception) { toast(ctx, "No app found to open this.") }

fun dial(ctx: Context, number: String) = openLink(ctx, "tel:$number")
fun whatsapp(ctx: Context, number: String, text: String = "Hello Shajons, I would like to make an inquiry.") =
    openLink(ctx, "https://wa.me/${number.filter { it.isDigit() }}?text=${Uri.encode(text)}")
fun mail(ctx: Context, to: String) = openLink(ctx, "mailto:$to")

fun prettyDate(iso: String): String = try {
    LocalDate.parse(iso).format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH))
} catch (e: Exception) { iso }

fun prettyTime(iso: String): String = try {
    java.time.OffsetDateTime.parse(iso).atZoneSameInstant(java.time.ZoneId.systemDefault())
        .format(DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a", Locale.ENGLISH))
} catch (e: Exception) { iso.take(16).replace('T', ' ') }

@Composable
fun ScreenHeader(title: String, subtitle: String? = null, trailing: (@Composable () -> Unit)? = null) {
    Column(Modifier.fillMaxWidth().background(Navy).statusBarsPadding().padding(horizontal = 20.dp, vertical = 18.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(title, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
                if (subtitle != null) Text(subtitle, color = Color(0xFFC9D6F0), fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
            }
            trailing?.invoke()
        }
    }
    Box(Modifier.fillMaxWidth().height(3.dp).background(Gold))
}

@Composable
fun Logo(modifier: Modifier = Modifier) {
    Box(modifier.clip(RoundedCornerShape(12.dp)).background(Color.White).padding(horizontal = 12.dp, vertical = 6.dp)) {
        Image(painterResource(R.drawable.logo), contentDescription = "Shajons Facility Management", modifier = Modifier.height(38.dp))
    }
}

@Composable
fun GoldButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    Button(onClick, modifier.heightIn(min = 48.dp), enabled = enabled, shape = RoundedCornerShape(50),
        colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Navy)) { Text(text, fontWeight = FontWeight.Bold) }
}

@Composable
fun BlueButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    Button(onClick, modifier.heightIn(min = 48.dp), enabled = enabled, shape = RoundedCornerShape(50),
        colors = ButtonDefaults.buttonColors(containerColor = Blue, contentColor = Color.White)) { Text(text, fontWeight = FontWeight.Bold) }
}

@Composable
fun LineButton(text: String, modifier: Modifier = Modifier, danger: Boolean = false, onClick: () -> Unit) {
    OutlinedButton(onClick, modifier.heightIn(min = 44.dp), shape = RoundedCornerShape(50),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = if (danger) Danger else Blue)) { Text(text, fontWeight = FontWeight.SemiBold) }
}

@Composable
fun Banner(text: String, error: Boolean = false, modifier: Modifier = Modifier) {
    Surface(modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp), color = if (error) Color(0xFFFDE7E5) else Color(0xFFE3F6EC)) {
        Text(text, Modifier.padding(14.dp), color = if (error) Danger else Color(0xFF0B5B36), fontSize = 14.sp)
    }
}

@Composable
fun FormField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier,
              keyboard: KeyboardType = KeyboardType.Text, minLines: Int = 1, enabled: Boolean = true) {
    OutlinedTextField(value, onChange, modifier.fillMaxWidth(), label = { Text(label) }, enabled = enabled,
        keyboardOptions = KeyboardOptions(keyboardType = keyboard), minLines = minLines, singleLine = minLines == 1,
        shape = RoundedCornerShape(12.dp))
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Dropdown(label: String, options: List<String>, selected: String, onSelect: (String) -> Unit, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(open, { open = !open }, modifier.fillMaxWidth()) {
        OutlinedTextField(selected, {}, readOnly = true, label = { Text(label) }, shape = RoundedCornerShape(12.dp),
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) },
            modifier = Modifier.menuAnchor().fillMaxWidth())
        ExposedDropdownMenu(open, { open = false }) {
            options.forEach { o -> DropdownMenuItem(text = { Text(o) }, onClick = { onSelect(o); open = false }) }
        }
    }
}

@Composable
fun Pill(text: String, bg: Color = Color(0xFFE6ECF7), fg: Color = Blue) {
    Text(text, Modifier.clip(RoundedCornerShape(50)).background(bg).padding(horizontal = 10.dp, vertical = 4.dp),
        color = fg, fontSize = 12.sp, fontWeight = FontWeight.Bold)
}

@Composable
fun Card(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Surface(modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = Color.White, shadowElevation = 1.dp,
        border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content)
    }
}

fun Modifier.clickableNoRipple(onClick: () -> Unit): Modifier = this.then(
    Modifier.clickable(interactionSource = androidx.compose.foundation.interaction.MutableInteractionSource(), indication = null, onClick = onClick)
)
