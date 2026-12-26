package org.stuvvion.einvoicing_app.platform

import android.annotation.SuppressLint
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONTokener
import org.stuvvion.einvoicing_app.features.sri.SriPage

@SuppressLint("SetJavaScriptEnabled") // Solo carga SRI en línea.
@Composable
actual fun SriWebView(url: String, modifier: Modifier, onReady: (SriPage) -> Unit) {
    AndroidView(modifier = modifier, factory = { context ->
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = WebViewClient()
            CookieManager.getInstance().removeAllCookies(null)
            loadUrl(url)
            val view = this
            onReady(object : SriPage {
                override suspend fun eval(script: String): String? = suspendCancellableCoroutine { next ->
                    // El resultado llega como JSON: una cadena viene entre comillas.
                    view.evaluateJavascript(script) { json -> next.resume(json?.let { JSONTokener(it).nextValue() as? String }) }
                }
            })
        }
    }, onRelease = { it.destroy() })
}
