package com.shajons.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MailOutline
import androidx.compose.material.icons.filled.Work
import androidx.compose.material.icons.filled.Build as BuildIcon
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.foundation.layout.imePadding
import androidx.core.content.ContextCompat

class MainActivity : ComponentActivity() {
    private var openExtra by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.dark(Navy.toArgb()))
        openExtra = intent?.getStringExtra("open")
        Push.ensureChannel(this)
        Push.subscribeOpenings(this)
        setContent { ShajonsTheme { Root(openExtra) { openExtra = null } } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        openExtra = intent.getStringExtra("open")
    }
}

private enum class Tab(val label: String) { Home("Home"), Jobs("Jobs"), Services("Services"), Contact("Contact") }

@Composable
private fun Root(openExtra: String?, consumed: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    var tab by rememberSaveable { mutableStateOf(Tab.Home) }
    var applying by remember { mutableStateOf(false) }
    var applyFor by remember { mutableStateOf<Opening?>(null) }
    var owner by rememberSaveable { mutableStateOf(false) }
    var service by remember { mutableStateOf<String?>(null) }

    val askNotifications = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
    }
    // A tapped notification: new applications open the owner area, new openings open the Jobs tab.
    LaunchedEffect(openExtra) {
        when (openExtra) {
            "inbox" -> owner = true
            "opening", "jobs" -> { owner = false; applying = false; tab = Tab.Jobs }
        }
        if (openExtra != null) consumed()
    }

    BackHandler(enabled = applying && !owner) { applying = false }
    BackHandler(enabled = !applying && !owner && tab != Tab.Home) { tab = Tab.Home }

    if (owner) { Box(Modifier.fillMaxSize().navigationBarsPadding().imePadding()) { OwnerGate(onExit = { owner = false }) }; return }
    if (applying) { Box(Modifier.fillMaxSize().navigationBarsPadding().imePadding()) { ApplyScreen(applyFor) { applying = false } }; return }

    Scaffold(
        containerColor = Soft,
        bottomBar = {
            NavigationBar(containerColor = androidx.compose.ui.graphics.Color.White) {
                Tab.values().forEach { t ->
                    NavigationBarItem(selected = tab == t, onClick = { tab = t },
                        icon = { Icon(when (t) { Tab.Home -> Icons.Filled.Home; Tab.Jobs -> Icons.Filled.Work; Tab.Services -> Icons.Filled.BuildIcon; Tab.Contact -> Icons.Filled.MailOutline }, t.label) },
                        label = { Text(t.label) },
                        colors = NavigationBarItemDefaults.colors(selectedIconColor = Navy, selectedTextColor = Navy, indicatorColor = Gold))
                }
            }
        },
    ) { pad ->
        Box(Modifier.fillMaxSize().padding(bottom = pad.calculateBottomPadding()).imePadding()) {
            when (tab) {
                Tab.Home -> HomeScreen(onJobs = { tab = Tab.Jobs }, onQuote = { service = it; tab = Tab.Contact }, onServices = { tab = Tab.Services })
                Tab.Jobs -> JobsScreen(onApply = { applyFor = it; applying = true })
                Tab.Services -> ServicesScreen(onEnquire = { service = it; tab = Tab.Contact })
                Tab.Contact -> ContactScreen(service, onOwner = { owner = true })
            }
        }
    }
}
