package org.stuvvion.einvoicing_app.platform

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import java.awt.Desktop
import java.awt.FileDialog
import java.awt.Frame
import java.io.File
import java.nio.file.Files
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
actual fun rememberFilePicker(extensions: List<String>, onPicked: (PickedFile) -> Unit): () -> Unit {
    val scope = rememberCoroutineScope()
    val current by rememberUpdatedState(onPicked)
    return {
        val dialog = FileDialog(null as Frame?, "Elegir archivo", FileDialog.LOAD).apply {
            if (extensions.isNotEmpty()) {
                setFilenameFilter { _, name -> name.substringAfterLast('.').lowercase() in extensions } // macOS
                file = extensions.joinToString(";") { "*.$it" } // Windows
            }
            isVisible = true
        }
        dialog.files.firstOrNull()?.let { f -> scope.launch { current(PickedFile(f.name, withContext(Dispatchers.IO) { f.readBytes() })) } }
    }
}

@Composable
actual fun rememberFileSaver(): (name: String, bytes: ByteArray) -> Unit = remember {
    { name, bytes ->
        val dialog = FileDialog(null as Frame?, "Guardar", FileDialog.SAVE).apply { file = name; isVisible = true }
        dialog.files.firstOrNull()?.writeBytes(bytes)
    }
}

@Composable
actual fun rememberDocumentViewer(): (name: String, content: String) -> Unit = remember {
    { name, content ->
        // Carpeta propia y privada de la sesión; se borra al cerrar la app.
        val folder = Files.createTempDirectory("stuvvion").toFile().apply { deleteOnExit() }
        val file = File(folder, name).apply { writeText(content); deleteOnExit() }
        if (Desktop.isDesktopSupported()) Desktop.getDesktop().browse(file.toURI())
    }
}
