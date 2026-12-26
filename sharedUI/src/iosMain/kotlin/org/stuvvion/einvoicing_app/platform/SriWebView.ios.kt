@file:OptIn(ExperimentalForeignApi::class)

package org.stuvvion.einvoicing_app.platform

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.UIKitView
import kotlin.coroutines.resume
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.coroutines.suspendCancellableCoroutine
import org.stuvvion.einvoicing_app.features.sri.SriPage
import platform.CoreGraphics.CGRectMake
import platform.Foundation.NSURL
import platform.Foundation.NSURLRequest
import platform.WebKit.WKWebView
import platform.WebKit.WKWebViewConfiguration
import platform.WebKit.WKWebsiteDataStore

@Composable
actual fun SriWebView(url: String, modifier: Modifier, onReady: (SriPage) -> Unit) {
    val view = remember {
        val configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore()
        WKWebView(frame = CGRectMake(0.0, 0.0, 390.0, 700.0), configuration = configuration)
    }
    LaunchedEffect(view) {
        view.loadRequest(NSURLRequest(uRL = NSURL(string = url)))
        onReady(object : SriPage {
            override suspend fun eval(script: String): String? = suspendCancellableCoroutine { next ->
                view.evaluateJavaScript(script) { result, _ -> next.resume(result as? String) }
            }
        })
    }
    UIKitView(factory = { view }, modifier = modifier)
}
