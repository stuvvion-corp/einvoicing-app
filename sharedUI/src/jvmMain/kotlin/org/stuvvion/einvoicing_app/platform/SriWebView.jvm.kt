package org.stuvvion.einvoicing_app.platform

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.awt.SwingPanel
import java.net.CookieHandler
import java.net.CookieManager
import javafx.application.Platform
import javafx.embed.swing.JFXPanel
import javafx.scene.Scene
import javafx.scene.web.WebEngine
import javafx.scene.web.WebView
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine
import org.stuvvion.einvoicing_app.features.sri.SriPage

@Composable
actual fun SriWebView(url: String, modifier: Modifier, onReady: (SriPage) -> Unit) {
    val browser = remember { DesktopBrowser() }
    LaunchedEffect(browser) {
        browser.load(url)
        onReady(browser)
    }
    DisposableEffect(browser) { onDispose { browser.close() } }
    SwingPanel(factory = { browser.panel }, modifier = modifier)
}

/** WebKit de JavaFX incrustado en la ventana de Compose. */
internal class DesktopBrowser : SriPage {
    val panel = JFXPanel() // inicia JavaFX
    private var engine: WebEngine? = null

    fun load(url: String) {
        Platform.setImplicitExit(false)
        Platform.runLater {
            CookieHandler.setDefault(CookieManager()) // sin la sesión de consultas anteriores
            val view = WebView()
            engine = view.engine.also { it.load(url) }
            panel.scene = Scene(view)
        }
    }

    override suspend fun eval(script: String): String? = suspendCancellableCoroutine { next ->
        Platform.runLater { next.resume(runCatching { engine?.executeScript(script) as? String }.getOrNull()) }
    }

    fun close() = Platform.runLater { engine?.load(null) }
}
