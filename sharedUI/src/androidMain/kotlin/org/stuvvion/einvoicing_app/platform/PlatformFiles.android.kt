package org.stuvvion.einvoicing_app.platform

import android.content.Context
import android.net.Uri
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
actual fun rememberFilePicker(extensions: List<String>, onPicked: (PickedFile) -> Unit): () -> Unit {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val current by rememberUpdatedState(onPicked)
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            withContext(Dispatchers.IO) { context.contentResolver.openInputStream(uri)?.use { PickedFile(context.displayName(uri), it.readBytes()) } }?.let { current(it) }
        }
    }
    // Un tipo sin MIME conocido (p. ej. .p12 en algunos equipos) obliga a mostrar todos los archivos.
    val types = extensions.map { MimeTypeMap.getSingleton().getMimeTypeFromExtension(it) }
    return { launcher.launch(if (types.isEmpty() || null in types) arrayOf("*/*") else types.filterNotNull().distinct().toTypedArray()) }
}

private fun Context.displayName(uri: Uri): String =
    contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } ?: "archivo"

@Composable
actual fun rememberFileSaver(): (name: String, bytes: ByteArray) -> Unit {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var pending by remember { mutableStateOf(ByteArray(0)) }
    var type by remember { mutableStateOf("application/pdf") }
    val save = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(type)) { uri ->
        if (uri != null) scope.launch(Dispatchers.IO) { context.contentResolver.openOutputStream(uri)?.use { it.write(pending) } }
    }
    return { name, bytes ->
        pending = bytes
        type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.')) ?: "application/octet-stream"
        save.launch(name)
    }
}

/** El HTML abre la impresión de Android (también guarda como PDF); lo demás se guarda donde la persona elija. */
@Composable
actual fun rememberDocumentViewer(): (name: String, content: String) -> Unit {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var pending by remember { mutableStateOf("") }
    val save = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/xml")) { uri ->
        if (uri != null) scope.launch(Dispatchers.IO) { context.contentResolver.openOutputStream(uri)?.use { it.write(pending.encodeToByteArray()) } }
    }
    return { name, content -> if (name.endsWith(".html")) context.printHtml(name.removeSuffix(".html"), content) else { pending = content; save.launch(name) } }
}

private fun Context.printHtml(title: String, html: String) {
    // JavaScript queda desactivado (valor por defecto de WebView).
    val view = WebView(this)
    view.webViewClient = object : WebViewClient() {
        override fun onPageFinished(view: WebView, url: String?) {
            (getSystemService(Context.PRINT_SERVICE) as PrintManager).print(title, view.createPrintDocumentAdapter(title), PrintAttributes.Builder().build())
        }
    }
    view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
}
