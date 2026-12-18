package com.shajons.app

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

data class Service(val title: String, val summary: String, val points: List<String>)

val SERVICES = listOf(
    Service("Building Maintenance", "Technical maintenance for offices, towers, hotels, clinics, schools and communities, delivered through planned schedules, a responsive helpdesk and clear reporting.",
        listOf("Planned and reactive maintenance", "Helpdesk and clear reporting", "Offices, towers, hotels, clinics and schools")),
    Service("IT Outsourcing", "From a reliable service desk to custom websites, mobile apps and ERP, a technology team you do not have to hire.",
        listOf("Service desk and IT support", "Websites, mobile apps and ERP", "For small businesses and large organizations")),
    Service("Cleaning Services", "Consistent, visible cleanliness delivered by trained, uniformed and supervised teams, from daily office cleaning to facade, floor restoration and infection-control programs.",
        listOf("Daily office cleaning", "Facade and floor restoration", "Infection-control programs")),
    Service("Education & Career Advisory", "Clear, personal guidance for families and institutions navigating the education landscape of the UAE and the Middle East, from the first school choice to the final university application.",
        listOf("School and university guidance", "Career advice", "For families and institutions")),
    Service("Talent Acquisition", "Shajons sources, screens and supplies qualified talent to companies across the UAE and the wider Middle East, from skilled technicians and hospitality teams to senior executives.",
        listOf("Skilled technicians and hospitality teams", "Senior executives", "Across the UAE and the Middle East")),
)

private val INQUIRY_SERVICES = listOf("Building Maintenance", "IT Outsourcing", "Cleaning Services", "Education & Career Advisory",
    "Talent Acquisition", "Integrated facility management", "Tablyvio restaurant POS", "Tablyvio distributor inquiry")

// ---------------------------------------------------------------------------------------------- Home
@Composable
fun HomeScreen(onJobs: () -> Unit, onQuote: (String?) -> Unit, onServices: () -> Unit) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Column(Modifier.fillMaxWidth().background(Navy).statusBarsPadding().padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Logo()
            Text("Facility management and business services in Dubai", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, lineHeight = 32.sp)
            Text("Building maintenance, IT outsourcing, cleaning, education and career advisory, and talent acquisition across the UAE and the Middle East.", color = Color(0xFFC9D6F0), fontSize = 15.sp)
            GoldButton("Current job openings", Modifier.fillMaxWidth(), onClick = onJobs)
            OutlinedButton({ onQuote(null) }, Modifier.fillMaxWidth().heightIn(min = 48.dp), shape = androidx.compose.foundation.shape.RoundedCornerShape(50),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) { Text("Request a quote", fontWeight = FontWeight.Bold) }
        }
        Box(Modifier.fillMaxWidth().height(3.dp).background(Gold))
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Our services", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
            SERVICES.forEach { s ->
                Card(Modifier.clickableNoRipple(onServices)) {
                    Text(s.title, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(s.summary, color = Muted, fontSize = 14.sp, maxLines = 3)
                }
            }
            Card {
                Text("Talk to us", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                Text("A senior member of our team responds to every inquiry.", color = Muted, fontSize = 14.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BlueButton("Call", Modifier.weight(1f)) { dial(ctx, PHONE_1) }
                    GoldButton("WhatsApp", Modifier.weight(1f)) { whatsapp(ctx, WHATSAPP) }
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------------------------- Services
@Composable
fun ServicesScreen(onEnquire: (String) -> Unit) {
    Column(Modifier.fillMaxSize()) {
        ScreenHeader("Services", "Five specialist service lines, available as one integrated agreement.")
        Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            SERVICES.forEach { s ->
                Card {
                    Text(s.title, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    Text(s.summary, color = Muted, fontSize = 14.sp)
                    s.points.forEach { Text("•  $it", fontSize = 14.sp) }
                    LineButton("Enquire about this service") { onEnquire(s.title) }
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------------------------- Jobs
@Composable
fun JobsScreen(onApply: (Opening?) -> Unit) {
    var list by remember { mutableStateOf<List<Opening>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(reload) {
        list = null; error = null
        try { list = Api.openings() } catch (e: Exception) { error = e.message }
    }
    Column(Modifier.fillMaxSize()) {
        ScreenHeader("Job openings", "Positions open right now across the UAE and the Middle East.")
        Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            when {
                error != null -> { Banner(error!!, true); LineButton("Try again") { reload++ } }
                list == null -> Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Blue) }
                list!!.isEmpty() -> Banner("There are no openings listed right now. Send a general application and we will contact you when a suitable position opens.")
                else -> list!!.groupBy { it.category }.forEach { (cat, items) ->
                    Text(cat.uppercase(), color = Muted, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    items.forEach { o ->
                        Card {
                            Text(o.title, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (o.location.isNotBlank()) Pill(o.location)
                                Pill("Closes ${prettyDate(o.closes)}", Color(0xFFFFF3CF), GoldDark)
                            }
                            if (o.requirements.isNotBlank()) Text(o.requirements, color = Muted, fontSize = 14.sp)
                            GoldButton("Apply for this position", Modifier.fillMaxWidth()) { onApply(o) }
                        }
                    }
                }
            }
            LineButton("Send a general application", Modifier.fillMaxWidth()) { onApply(null) }
            LineButton("Refresh", Modifier.fillMaxWidth()) { reload++ }
        }
    }
}

// ---------------------------------------------------------------------------------------------- Apply
@Composable
fun ApplyScreen(initial: Opening?, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val general = "General application (position not listed)"
    var openings by remember { mutableStateOf<List<Opening>>(emptyList()) }
    var role by remember { mutableStateOf(initial?.formValue ?: general) }
    var name by remember { mutableStateOf("") }; var email by remember { mutableStateOf("") }; var phone by remember { mutableStateOf("") }
    var nationality by remember { mutableStateOf("") }; var location by remember { mutableStateOf("") }; var exp by remember { mutableStateOf("") }
    var country by remember { mutableStateOf("United Arab Emirates") }; var avail by remember { mutableStateOf("Immediately") }
    var visa by remember { mutableStateOf("Prefer not to say") }; var about by remember { mutableStateOf("") }
    var file by remember { mutableStateOf<Picked?>(null) }
    var busy by remember { mutableStateOf(false) }; var msg by remember { mutableStateOf<String?>(null) }; var err by remember { mutableStateOf<String?>(null) }
    var done by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { try { openings = Api.openings() } catch (e: Exception) { /* dropdown still has the general option */ } }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) try { file = Api.readPicked(ctx, uri); err = null } catch (e: Exception) { err = e.message }
    }
    val roleOptions = (openings.map { it.formValue } + listOfNotNull(initial?.formValue)).distinct() + general

    Column(Modifier.fillMaxSize()) {
        ScreenHeader("Apply", "Your details go straight to our recruiters.", trailing = { TextButton(onBack) { Text("Back", color = Gold, fontWeight = FontWeight.Bold) } })
        if (done) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Banner("Thank you. Your application and resume have been received. Our recruiters will contact you when a suitable role opens.")
                BlueButton("Back to openings", Modifier.fillMaxWidth(), onClick = onBack)
            }
            return@Column
        }
        Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Dropdown("Position you are applying for *", roleOptions, role, { role = it })
            FormField("Full name *", name, { name = it })
            FormField("Email *", email, { email = it }, keyboard = KeyboardType.Email)
            FormField("Phone / WhatsApp *", phone, { phone = it }, keyboard = KeyboardType.Phone)
            FormField("Nationality", nationality, { nationality = it })
            FormField("Current location", location, { location = it })
            FormField("Years of experience", exp, { exp = it.filter { c -> c.isDigit() }.take(2) }, keyboard = KeyboardType.Number)
            Dropdown("Preferred country", listOf("United Arab Emirates", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman", "Any GCC country"), country, { country = it })
            Dropdown("Availability", listOf("Immediately", "Within 2 weeks", "Within a month", "More than a month"), avail, { avail = it })
            Dropdown("Visa status", listOf("UAE residence visa", "Visit / tourist visa", "Canceled / not currently employed", "Outside the UAE", "Prefer not to say"), visa, { visa = it })
            FormField("Skills, qualifications or other roles", about, { about = it }, minLines = 3)
            OutlinedButton({ pick.launch("*/*") }, Modifier.fillMaxWidth().heightIn(min = 52.dp), shape = androidx.compose.foundation.shape.RoundedCornerShape(12.dp)) {
                Text(file?.let { "Resume: ${it.name}" } ?: "Attach your resume (PDF or Word, up to 8 MB) *")
            }
            if (err != null) Banner(err!!, true)
            GoldButton(if (busy) "Sending..." else "Submit application", Modifier.fillMaxWidth(), enabled = !busy) {
                err = null
                when {
                    name.isBlank() || email.isBlank() || phone.isBlank() -> err = "Please fill in your name, email and phone."
                    !android.util.Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches() -> err = "Please enter a valid email address."
                    file == null -> err = "Please attach your resume."
                    else -> { busy = true; scope.launch {
                        try {
                            Api.submit("candidate", mapOf("c-name" to name.trim(), "c-email" to email.trim(), "c-phone" to phone.trim(),
                                "c-nationality" to nationality.trim(), "c-location" to location.trim(), "c-exp" to exp, "role" to role,
                                "c-country" to country, "c-avail" to avail, "c-visa" to visa, "about" to about.trim(), "consent" to "yes"), file)
                            done = true
                        } catch (e: Exception) { err = e.message } finally { busy = false }
                    } }
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}

// ---------------------------------------------------------------------------------------------- Contact
@Composable
fun ContactScreen(initialService: String?, onOwner: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }; var company by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }; var phone by remember { mutableStateOf("") }
    var service by remember(initialService) { mutableStateOf(initialService ?: INQUIRY_SERVICES[0]) }
    var brief by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }; var err by remember { mutableStateOf<String?>(null) }; var done by remember { mutableStateOf(false) }

    Column(Modifier.fillMaxSize()) {
        ScreenHeader("Contact us", "Tell us about your property, organization or requirement.")
        Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Card {
                Text("Reach us directly", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                Text("Dubai, United Arab Emirates", color = Muted, fontSize = 14.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BlueButton("Call", Modifier.weight(1f)) { dial(ctx, PHONE_1) }
                    GoldButton("WhatsApp", Modifier.weight(1f)) { whatsapp(ctx, WHATSAPP) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    LineButton("Call 2nd line", Modifier.weight(1f)) { dial(ctx, PHONE_2) }
                    LineButton("Email", Modifier.weight(1f)) { mail(ctx, EMAIL) }
                }
                Text("$EMAIL   |   +971 55 819 4662   |   +971 58 309 2199", color = Muted, fontSize = 12.sp)
            }
            if (done) {
                Banner("Thank you. Your inquiry has been received. A senior member of our team will respond shortly.")
            } else {
                Text("Send an inquiry", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, modifier = Modifier.padding(top = 8.dp))
                FormField("Full name *", name, { name = it })
                FormField("Company", company, { company = it })
                FormField("Email *", email, { email = it }, keyboard = KeyboardType.Email)
                FormField("Phone", phone, { phone = it }, keyboard = KeyboardType.Phone)
                Dropdown("Service of interest", INQUIRY_SERVICES, service, { service = it })
                FormField("How can we help? *", brief, { brief = it }, minLines = 4)
                if (err != null) Banner(err!!, true)
                GoldButton(if (busy) "Sending..." else "Send inquiry", Modifier.fillMaxWidth(), enabled = !busy) {
                    err = null
                    when {
                        name.isBlank() || email.isBlank() || brief.isBlank() -> err = "Please fill in your name, email and message."
                        !android.util.Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches() -> err = "Please enter a valid email address."
                        else -> { busy = true; scope.launch {
                            try {
                                Api.submit("inquiry", mapOf("name" to name.trim(), "company" to company.trim(), "email" to email.trim(),
                                    "phone" to phone.trim(), "service" to service, "brief" to brief.trim()))
                                done = true
                            } catch (e: Exception) { err = e.message } finally { busy = false }
                        } }
                    }
                }
            }
            TextButton(onOwner, Modifier.align(Alignment.CenterHorizontally)) { Text("Owner login", color = Muted, fontSize = 13.sp) }
            Spacer(Modifier.height(12.dp))
        }
    }
}
