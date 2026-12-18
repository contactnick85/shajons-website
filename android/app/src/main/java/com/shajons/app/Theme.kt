package com.shajons.app

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val Navy = Color(0xFF06183A)
val Blue = Color(0xFF0A2A5C)
val Gold = Color(0xFFF2B31B)
val GoldDark = Color(0xFF8A6200)
val Soft = Color(0xFFF4F6FB)
val Line = Color(0xFFE1E6F0)
val Muted = Color(0xFF586480)
val Danger = Color(0xFFB3261E)

private val colors = lightColorScheme(
    primary = Blue, onPrimary = Color.White,
    secondary = Gold, onSecondary = Navy,
    tertiary = Gold, onTertiary = Navy,
    background = Soft, onBackground = Navy,
    surface = Color.White, onSurface = Navy,
    surfaceVariant = Color(0xFFE6ECF7), onSurfaceVariant = Muted,
    outline = Color(0xFFC9D1DE), error = Danger,
)

@Composable
fun ShajonsTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colors, content = content)
}
