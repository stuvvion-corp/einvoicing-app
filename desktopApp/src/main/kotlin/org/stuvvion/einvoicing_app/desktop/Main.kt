package org.stuvvion.einvoicing_app.desktop

import java.util.Locale
import androidx.compose.ui.graphics.painter.BitmapPainter
import androidx.compose.ui.graphics.toComposeImageBitmap
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState
import java.awt.Dimension
import javax.imageio.ImageIO
import org.stuvvion.einvoicing_app.App
import org.stuvvion.einvoicing_app.core.config.AppEnvironment
import org.stuvvion.einvoicing_app.core.config.EnvironmentConfig
import org.stuvvion.einvoicing_app.di.AppContainer

/** macOS, Windows y Linux. El ambiente y las URLs quedan fijados al crear el instalador (ver `build.gradle.kts`). */
fun main() {
    fun setting(name: String) = System.getProperty("stuvvion.$name").orEmpty()
    val container = AppContainer(
        EnvironmentConfig(AppEnvironment.parse(setting("environment")), setting("authBaseUrl"), setting("apiBaseUrl")),
        desktopSecureStorage("org.stuvvion.einvoicing"),
    )
    val icon = BitmapPainter(ImageIO.read(object {}.javaClass.getResource("/icon.png")).toComposeImageBitmap())
    application {
        Window(onCloseRequest = ::exitApplication, title = if (Locale.getDefault().language == "es") "STUVVION Facturación" else "STUVVION Invoicing", icon = icon, state = rememberWindowState(width = 1280.dp, height = 820.dp)) {
            window.minimumSize = Dimension(380, 560)
            App(container)
        }
    }
}
